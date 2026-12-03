import { render, screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { expect, it } from 'vitest'

import { AfterFirstCommit } from './after-first-commit'

/** Records, at its own first commit, what else that commit put in the document. */
function FirstCommitProbe({ seen }: { seen: { deferred: boolean; placeholder: boolean }[] }) {
  useLayoutEffect(() => {
    seen.push({
      deferred: document.querySelector('[data-testid="deferred"]') !== null,
      placeholder: document.querySelector('[data-testid="placeholder"]') !== null,
    })
  }, [seen])
  return <p>Canvas</p>
}

it('commits the surrounding page first and the deferred children afterwards', async () => {
  const seen: { deferred: boolean; placeholder: boolean }[] = []
  render(
    <>
      <FirstCommitProbe seen={seen} />
      <AfterFirstCommit placeholder={<span data-testid="placeholder" />}>
        <span data-testid="deferred">Tool panel</span>
      </AfterFirstCommit>
    </>,
  )
  // In the first commit the page is there with the placeholder, not the panel.
  expect(seen[0]).toEqual({ deferred: false, placeholder: true })
  expect(await screen.findByText('Tool panel')).toBeInTheDocument()
  expect(screen.queryByTestId('placeholder')).not.toBeInTheDocument()
})
