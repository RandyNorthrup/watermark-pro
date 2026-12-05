import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ChoiceGroup } from './choice-group'

const CHOICES = [
  { value: 'fit', label: 'Fit', description: 'Fit inside' },
  { value: 'fill', label: 'Fill' },
  { value: 'stretch', label: 'Stretch' },
] as const

type Mode = (typeof CHOICES)[number]['value']

function Picker({ onChange }: { onChange: (value: Mode) => void }) {
  const [value, setValue] = useState<Mode>('fill')
  return (
    <ChoiceGroup
      label="Mode"
      value={value}
      choices={CHOICES}
      onChange={(next) => {
        onChange(next)
        setValue(next)
      }}
    />
  )
}

describe('ChoiceGroup', () => {
  it('is a labelled radio group whose checked choice is the only tab stop', () => {
    render(<Picker onChange={vi.fn()} />)
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeInTheDocument()
    const fill = screen.getByRole('radio', { name: 'Fill' })
    expect(fill).toBeChecked()
    expect(fill).toHaveAttribute('data-state', 'checked')
    expect(fill).toHaveAttribute('tabindex', '0')
    const fit = screen.getByRole('radio', { name: 'Fit' })
    expect(fit).not.toBeChecked()
    expect(fit).toHaveAttribute('tabindex', '-1')
    expect(fit).toHaveAttribute('title', 'Fit inside')
  })

  it('checks a clicked choice and reports only changes', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Picker onChange={onChange} />)
    await user.click(screen.getByRole('radio', { name: 'Fill' }))
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('radio', { name: 'Stretch' }))
    expect(onChange).toHaveBeenCalledWith('stretch')
    expect(screen.getByRole('radio', { name: 'Stretch' })).toBeChecked()
  })

  it('moves and checks with the arrow keys, wrapping, and ignores Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Picker onChange={onChange} />)
    await user.tab()
    expect(screen.getByRole('radio', { name: 'Fill' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('radio', { name: 'Stretch' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Stretch' })).toBeChecked()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Fit' })).toBeChecked()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('radio', { name: 'Stretch' })).toBeChecked()
    await user.keyboard('{Home}')
    expect(screen.getByRole('radio', { name: 'Fit' })).toBeChecked()
    await user.keyboard('{End}')
    expect(screen.getByRole('radio', { name: 'Stretch' })).toBeChecked()
    onChange.mockClear()
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps the group reachable when no choice matches the value', () => {
    render(<ChoiceGroup<string> label="Mode" value="none" choices={CHOICES} onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: 'Fit' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Fill' })).toHaveAttribute('tabindex', '-1')
  })
})
