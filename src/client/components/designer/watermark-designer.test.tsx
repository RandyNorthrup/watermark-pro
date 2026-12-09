import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { setLocale } from '../../i18n'
import { seedOwnerWorkspace } from '../../test-support/fake-auth-client'
import { fakeAuth, installFakeAuth } from '../../test-support/fake-auth-module'
import { installLibraryApi } from '../../test-support/fake-library-api'
import { renderedSpecs, resetFakePreview } from '../../test-support/fake-preview'
import { mockElementBounds } from '../../test-support/mock-element-bounds'
import { renderApp } from '../../test-support/render-app'

vi.mock('../../lib/auth-client', () => import('../../test-support/fake-auth-module'))
vi.mock('../../lib/preview', () => import('../../test-support/fake-preview'))

beforeEach(() => {
  installFakeAuth()
  seedOwnerWorkspace(fakeAuth())
  installLibraryApi()
  resetFakePreview()
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() })
  mockElementBounds()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('renders the preview again when the interface language changes', async () => {
  // Date stamps follow the interface language, so the preview must be redrawn
  // to match what export produces, even though no mark setting changed.
  renderApp('/app/library/new')
  await screen.findByRole('textbox', { name: 'Text' })
  await waitFor(() => expect(renderedSpecs.length).toBeGreaterThan(0))
  const before = renderedSpecs.length
  try {
    await act(() => setLocale('fr'))
    await waitFor(() => expect(renderedSpecs.length).toBeGreaterThan(before))
  } finally {
    await act(() => setLocale('en'))
  }
})

it('inserts symbols at the text selection with undo and refuses to exceed the text limit', async () => {
  const user = userEvent.setup()
  renderApp('/app/library/new')
  const text = await screen.findByRole('textbox', { name: 'Text' })
  const toolbar = screen.getByRole('toolbar', { name: 'Text symbols' })
  expect(toolbar.parentElement).toBe(text.parentElement)
  expect(text).toHaveAccessibleDescription('Up to 120 characters.')
  expect(screen.queryByRole('link', { name: /license/i })).not.toBeInTheDocument()
  fireEvent.change(text, { target: { value: 'ABCD' } })
  if (!(text instanceof HTMLTextAreaElement)) throw new TypeError('Expected text editor')
  text.focus()
  text.setSelectionRange(1, 3)
  await user.click(screen.getByRole('button', { name: 'Insert ©' }))
  expect(text).toHaveValue('A©D')
  await waitFor(() => expect(text).toHaveFocus())
  expect(text.selectionStart).toBe(2)
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(text).toHaveValue('ABCD')
  fireEvent.change(text, { target: { value: 'A'.repeat(120) } })
  text.setSelectionRange(120, 120)
  await user.click(screen.getByRole('button', { name: 'Insert ™' }))
  expect(text).toHaveValue('A'.repeat(120))
  expect(screen.getByText(/Text is full/)).toBeVisible()
})

it('shows a successfully saved preset even while a subsequent network refresh remains unresolved', async () => {
  const user = userEvent.setup()
  const { queryClient, router } = renderApp('/app/library/new')
  const name = await screen.findByLabelText('Watermark name')
  await user.type(name, 'Durably saved fixture')
  const refresh = Promise.withResolvers<undefined>()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockReturnValue(refresh.promise)
  await user.click(screen.getByRole('button', { name: 'Save watermark' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/library'))
  expect(
    await screen.findByRole('link', { name: 'Open Durably saved fixture in the editor' }),
  ).toBeVisible()
  expect(invalidate).toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Loading Save watermark' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Open Unsaved fixture in the editor' })).toBeNull()
  refresh.resolve(undefined)
})

it('undoes form/spec changes and supports native modifier shortcuts without losing kind drafts', async () => {
  const user = userEvent.setup()
  renderApp('/app/library/new')
  const name = await screen.findByLabelText('Watermark name')
  const text = screen.getByRole('textbox', { name: 'Text' })
  const initialText = (text as HTMLTextAreaElement).value
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
  fireEvent.change(name, { target: { value: 'Signature' } })
  fireEvent.change(text, { target: { value: 'First text' } })
  await user.click(screen.getByRole('tab', { name: 'Shape' }))
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('First text')
  fireEvent.keyDown(name, { key: 'z', ctrlKey: true })
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue(initialText)
  fireEvent.keyDown(name, { key: 'z', metaKey: true, shiftKey: true })
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('First text')
  fireEvent.keyDown(name, { key: 'y', ctrlKey: true })
  expect(screen.getByRole('tab', { name: 'Shape' })).toHaveAttribute('aria-selected', 'true')
  await user.click(screen.getByRole('tab', { name: 'Text' }))
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('First text')
  expect(name).toHaveValue('Signature')
})

it('records a complete drag as one undoable change while final render uses final pointer coordinates', async () => {
  const user = userEvent.setup()
  renderApp('/app/library/new')
  const text = await screen.findByRole('textbox', { name: 'Text' })
  fireEvent.change(text, { target: { value: 'Canvas text' } })
  const frame = await screen.findByRole('group', { name: /Watermark position/ })
  await waitFor(() => expect(renderedSpecs.at(-1)).toMatchObject({ text: 'Canvas text' }))
  const initialPlacement = renderedSpecs.at(-1)?.placement
  fireEvent.pointerDown(frame, { pointerId: 1, clientX: 384, clientY: 288 })
  for (let x = 300; x > 200; x -= 1)
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: x, clientY: 160, altKey: true })
  fireEvent.pointerUp(frame, { pointerId: 1, clientX: 240, clientY: 160, altKey: true })
  await waitFor(() =>
    expect(renderedSpecs.at(-1)?.placement).toEqual({ mode: 'custom', x: 0.5, y: 0.5 }),
  )
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(renderedSpecs.at(-1)?.placement).toEqual(initialPlacement))
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('Canvas text')
  await user.click(screen.getByRole('button', { name: 'Redo' }))
  await waitFor(() =>
    expect(renderedSpecs.at(-1)?.placement).toEqual({ mode: 'custom', x: 0.5, y: 0.5 }),
  )
})

it('returns changed placement and appearance sliders to their defaults in one action', async () => {
  const user = userEvent.setup()
  renderApp('/app/library/new')
  await screen.findByRole('textbox', { name: 'Text' })

  await user.click(screen.getByRole('tab', { name: 'Style' }))
  const rotation = await screen.findByRole('slider', { name: 'Rotation' })
  fireEvent.change(rotation, { target: { value: '27' } })
  expect(rotation).toHaveValue('27')
  await user.click(screen.getByRole('button', { name: 'Reset Rotation' }))
  expect(rotation).toHaveValue('0')

  await user.click(screen.getByRole('tab', { name: 'Placement' }))
  await user.click(await screen.findByRole('radio', { name: 'Custom' }))
  const horizontal = screen.getByRole('slider', { name: 'Horizontal' })
  fireEvent.change(horizontal, { target: { value: '0.2' } })
  await user.click(screen.getByRole('button', { name: 'Reset Horizontal' }))
  expect(horizontal).toHaveValue('0.5')
})
