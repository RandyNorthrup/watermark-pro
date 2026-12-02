import { useTranslation } from 'react-i18next'

import {
  CONTRAST_VARIANTS,
  type ContrastVariant,
  MAX_MARGIN,
  MAX_ROTATION_DEGREES,
  MAX_SCALE,
  MAX_TILE_SPACING,
  MIN_SCALE,
  MIN_TILE_SPACING,
  type WatermarkSpec,
} from '../../../shared/watermark'
import { blankSpec, defaultSpecFor, withContrast, withStyle } from '../../lib/spec-edit'
import { EMOJI_FONT_STACK } from '../../symbols/emoji-font'
import { ChoiceGroup } from '../ui/choice-group'
import { ColorInput } from '../ui/color-input'
import { SliderField } from '../ui/slider-field'
import { Switch } from '../ui/switch'

interface StylePanelProps {
  spec: WatermarkSpec
  onChange: (spec: WatermarkSpec) => void
}

const CONTRAST_CHOICES = [
  { value: 'auto', label: 'designer.style.auto', description: 'designer.style.autoDescription' },
  {
    value: 'manual',
    label: 'designer.style.manual',
    description: 'designer.style.manualDescription',
  },
  {
    value: 'colour',
    label: 'designer.style.colour',
    description: 'designer.style.colourDescription',
  },
] as const

/** A brand-ish default for the colour picker: the app's own accent. */
const DEFAULT_INK_COLOUR = '#8e354f'

type InkKey = 'designer.style.inkLight' | 'designer.style.inkDark'

const VARIANT_CHOICES: readonly { value: ContrastVariant; label: InkKey }[] = CONTRAST_VARIANTS.map(
  (variant) => ({
    value: variant,
    label: variant === 'light' ? 'designer.style.inkLight' : 'designer.style.inkDark',
  }),
)

const DEFAULT_MANUAL_OUTLINE = 0.5
const PERCENT = 100
const FRACTION_STEP = 0.01
const ROTATION_STEP = 1
const SPACING_STEP = 0.1

function percent(value: number): string {
  return `${String(Math.round(value * PERCENT))}%`
}

function degrees(value: number): string {
  return `${String(Math.round(value))}°`
}

function multiple(value: number): string {
  return `${value.toFixed(1)}×`
}

/** The contrast setting a mode switch starts from; the outline strength carries over. */
function contrastFor(
  mode: WatermarkSpec['contrast']['mode'],
  current: WatermarkSpec['contrast'],
): WatermarkSpec['contrast'] {
  const outline = current.mode === 'auto' ? DEFAULT_MANUAL_OUTLINE : current.outline
  switch (mode) {
    case 'auto': {
      return { mode }
    }
    case 'manual': {
      return { mode, variant: 'light', outline }
    }
    case 'colour': {
      return { mode, colour: DEFAULT_INK_COLOUR, outline }
    }
  }
}

export function StylePanel({ spec, onChange }: StylePanelProps) {
  const { t } = useTranslation()
  const { style, contrast } = spec
  const defaultStyle = defaultSpecFor(spec.kind, blankSpec()).style
  const resetLabel = (label: string) => t('editor.adjust.reset', { name: label })
  const hasContrast =
    spec.kind !== 'shape' || (spec.stroke.width > 0 && spec.stroke.colour === null)
  const hasBackdrop = spec.kind === 'text' || spec.kind === 'symbol'
  const isEmoji =
    spec.kind === 'symbol' &&
    spec.symbol.type === 'glyph' &&
    spec.symbol.fontFamily === EMOJI_FONT_STACK
  const contrastChoices = CONTRAST_CHOICES.map((choice) => ({
    ...choice,
    label: t(choice.label),
    description: t(choice.description),
  }))
  const variantChoices = VARIANT_CHOICES.map((choice) => ({ ...choice, label: t(choice.label) }))
  return (
    <div className="flex flex-col gap-6">
      {hasContrast ? (
        <section aria-labelledby="contrast-heading" className="flex flex-col gap-3">
          <h2 id="contrast-heading" className="text-sm font-semibold">
            {t('designer.style.contrast')}
          </h2>
          {isEmoji ? (
            <p className="text-sm text-ink-muted">{t('designer.style.emojiHint')}</p>
          ) : null}
          <ChoiceGroup
            label={t('designer.style.contrastMode')}
            value={contrast.mode}
            choices={contrastChoices}
            onChange={(mode) => {
              onChange(withContrast(spec, contrastFor(mode, contrast)))
            }}
          />
          {contrast.mode === 'auto' ? (
            <p className="text-sm text-ink-muted">{t('designer.style.autoHint')}</p>
          ) : (
            <div className="flex flex-col gap-4">
              {contrast.mode === 'manual' ? (
                <ChoiceGroup
                  label={t('designer.style.ink')}
                  value={contrast.variant}
                  choices={variantChoices}
                  onChange={(variant) => {
                    onChange(withContrast(spec, { ...contrast, variant }))
                  }}
                />
              ) : (
                <label className="flex items-center justify-between gap-3 text-sm font-medium">
                  {t('designer.style.inkColour')}
                  <span className="flex items-center gap-2 font-mono text-xs text-ink-muted">
                    {contrast.colour}
                    <ColorInput
                      value={contrast.colour}
                      onChange={(event) => {
                        onChange(withContrast(spec, { ...contrast, colour: event.target.value }))
                      }}
                    />
                  </span>
                </label>
              )}
              {spec.kind === 'shape' ? null : (
                <SliderField
                  label={t('designer.style.outlineStrength')}
                  value={contrast.outline}
                  min={0}
                  max={1}
                  step={FRACTION_STEP}
                  format={percent}
                  resetValue={DEFAULT_MANUAL_OUTLINE}
                  resetLabel={resetLabel(t('designer.style.outlineStrength'))}
                  onChange={(outline) => {
                    onChange(withContrast(spec, { ...contrast, outline }))
                  }}
                />
              )}
            </div>
          )}
        </section>
      ) : null}

      <section aria-labelledby="appearance-heading" className="tool-section flex flex-col gap-4">
        <h2 id="appearance-heading" className="text-sm font-semibold">
          {t('designer.style.appearance')}
        </h2>
        <SliderField
          label={t('designer.style.opacity')}
          value={style.opacity}
          min={0}
          max={1}
          step={FRACTION_STEP}
          format={percent}
          resetValue={defaultStyle.opacity}
          resetLabel={resetLabel(t('designer.style.opacity'))}
          onChange={(opacity) => {
            onChange(withStyle(spec, { opacity }))
          }}
        />
        <SliderField
          label={t('designer.style.size')}
          value={style.scale}
          min={MIN_SCALE}
          max={MAX_SCALE}
          step={FRACTION_STEP}
          format={(value) => t('designer.style.ofWidth', { percent: percent(value) })}
          resetValue={defaultStyle.scale}
          resetLabel={resetLabel(t('designer.style.size'))}
          onChange={(scale) => {
            onChange(withStyle(spec, { scale }))
          }}
        />
        <SliderField
          label={t('designer.style.rotation')}
          value={style.rotation}
          min={-MAX_ROTATION_DEGREES}
          max={MAX_ROTATION_DEGREES}
          step={ROTATION_STEP}
          format={degrees}
          resetValue={defaultStyle.rotation}
          resetLabel={resetLabel(t('designer.style.rotation'))}
          onChange={(rotation) => {
            onChange(withStyle(spec, { rotation }))
          }}
        />
        <SliderField
          label={t('designer.style.margin')}
          value={style.margin}
          min={0}
          max={MAX_MARGIN}
          step={FRACTION_STEP}
          format={percent}
          resetValue={defaultStyle.margin}
          resetLabel={resetLabel(t('designer.style.margin'))}
          disabled={style.tiling.enabled}
          onChange={(margin) => {
            onChange(withStyle(spec, { margin }))
          }}
        />
      </section>

      {hasBackdrop ? (
        <section aria-labelledby="backdrop-heading" className="tool-section flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 id="backdrop-heading" className="text-sm font-semibold">
              {t('designer.style.backdrop')}
            </h2>
            <Switch
              aria-label={t('designer.style.backdrop')}
              isChecked={style.backdrop.enabled}
              onCheckedChange={(isEnabled) => {
                onChange(withStyle(spec, { backdrop: { enabled: isEnabled } }))
              }}
            />
          </div>
          <SliderField
            label={t('designer.style.boxOpacity')}
            value={style.backdrop.opacity}
            min={0}
            max={1}
            step={FRACTION_STEP}
            format={percent}
            resetValue={defaultStyle.backdrop.opacity}
            resetLabel={resetLabel(t('designer.style.boxOpacity'))}
            disabled={!style.backdrop.enabled}
            onChange={(opacity) => {
              onChange(withStyle(spec, { backdrop: { opacity } }))
            }}
          />
        </section>
      ) : null}

      <section aria-labelledby="tiling-heading" className="tool-section flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 id="tiling-heading" className="text-sm font-semibold">
            {t('designer.style.tiling')}
          </h2>
          <Switch
            aria-label={t('designer.style.tiling')}
            isChecked={style.tiling.enabled}
            onCheckedChange={(isEnabled) => {
              onChange(withStyle(spec, { tiling: { enabled: isEnabled } }))
            }}
          />
        </div>
        <SliderField
          label={t('designer.style.spacing')}
          value={style.tiling.spacing}
          min={MIN_TILE_SPACING}
          max={MAX_TILE_SPACING}
          step={SPACING_STEP}
          format={multiple}
          resetValue={defaultStyle.tiling.spacing}
          resetLabel={resetLabel(t('designer.style.spacing'))}
          disabled={!style.tiling.enabled}
          onChange={(spacing) => {
            onChange(withStyle(spec, { tiling: { spacing } }))
          }}
        />
      </section>
    </div>
  )
}
