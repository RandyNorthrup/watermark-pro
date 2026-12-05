import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Tabs } from './tabs'

function Panels({ onValueChange }: { onValueChange?: (value: string) => void }) {
  return (
    <Tabs.Root defaultValue="mark" onValueChange={onValueChange}>
      <Tabs.List aria-label="Sections">
        <Tabs.Trigger value="mark">Mark</Tabs.Trigger>
        <Tabs.Trigger value="placement">Placement</Tabs.Trigger>
        <Tabs.Trigger value="style">Style</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="mark">Mark controls</Tabs.Content>
      <Tabs.Content value="placement">Placement controls</Tabs.Content>
      <Tabs.Content value="style">Style controls</Tabs.Content>
    </Tabs.Root>
  )
}

function Controlled() {
  const [value, setValue] = useState('a')
  return (
    <>
      <Tabs.Root value={value} onValueChange={setValue}>
        <Tabs.List aria-label="Controlled">
          <Tabs.Trigger value="a">A</Tabs.Trigger>
          <Tabs.Trigger value="b">B</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="a">Panel A</Tabs.Content>
        <Tabs.Content value="b">Panel B</Tabs.Content>
      </Tabs.Root>
      <button type="button" onClick={() => setValue('b')}>
        Show B
      </button>
    </>
  )
}

describe('Tabs', () => {
  it('ties each tab to its panel and renders only the selected panel', () => {
    render(<Panels />)
    const mark = screen.getByRole('tab', { name: 'Mark' })
    const placement = screen.getByRole('tab', { name: 'Placement' })
    expect(screen.getByRole('tablist', { name: 'Sections' })).toBeInTheDocument()
    expect(mark).toHaveAttribute('aria-selected', 'true')
    expect(mark).toHaveAttribute('data-state', 'active')
    expect(placement).toHaveAttribute('aria-selected', 'false')
    expect(placement).toHaveAttribute('data-state', 'inactive')
    const panel = screen.getByRole('tabpanel', { name: 'Mark' })
    expect(panel).toHaveTextContent('Mark controls')
    expect(mark).toHaveAttribute('aria-controls', panel.id)
    expect(screen.queryByText('Placement controls')).not.toBeInTheDocument()
    const hiddenPanelId = placement.getAttribute('aria-controls') ?? ''
    const hiddenPanel = document.querySelector(`#${CSS.escape(hiddenPanelId)}`)
    expect(hiddenPanel).toHaveAttribute('hidden')
  })

  it('selects with the pointer and keeps the selected tab the only tab stop', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Panels onValueChange={onValueChange} />)
    await user.click(screen.getByRole('tab', { name: 'Style' }))
    expect(onValueChange).toHaveBeenCalledWith('style')
    expect(screen.getByRole('tabpanel', { name: 'Style' })).toHaveTextContent('Style controls')
    expect(screen.getByRole('tab', { name: 'Style' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tab', { name: 'Mark' })).toHaveAttribute('tabindex', '-1')
  })

  it('moves and selects with the arrow, Home and End keys, wrapping at the ends', async () => {
    const user = userEvent.setup()
    render(<Panels />)
    await user.tab()
    expect(screen.getByRole('tab', { name: 'Mark' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Style' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Style controls')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Mark' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Style controls')
    await user.keyboard('{Home}')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Mark controls')
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(screen.getByRole('tab', { name: 'Mark' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('tabpanel')).toHaveFocus()
  })

  it('follows a controlled value', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel A')
    await user.click(screen.getByRole('button', { name: 'Show B' }))
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel B')
  })

  it('refuses parts used outside a tab set', () => {
    vi.spyOn(console, 'error').mockImplementation(() => null)
    expect(() => render(<Tabs.Trigger value="x">X</Tabs.Trigger>)).toThrow(
      'Tabs.Trigger must be inside Tabs.Root.',
    )
  })
})
