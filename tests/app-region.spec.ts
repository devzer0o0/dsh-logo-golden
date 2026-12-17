// @vitest-environment jsdom
/**
 * Regression: the sweep popover's backdrop must not carry the host's macOS
 * no-drag region.
 *
 * The popover is a direct child of body, so the host subtracts it from the
 * native window drag (`body > :not(#root)`). The popover itself is
 * pointer-transparent, but its ::backdrop covers the whole window and inherits
 * that subtraction, which makes the window undraggable for as long as the
 * popover is open — including between sweeps. The plugin resets app-region on
 * that one backdrop, and this test compiles the stylesheet with the same
 * lightningcss CSS Modules transform the client bundle uses, so it fails if
 * the rule is dropped, scoped too broadly, or loses its !important.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { transform } from 'lightningcss'

const source = readFileSync('src/client/brand-gold.module.css', 'utf8')

const compiled = transform({
  filename: 'src/client/brand-gold.module.css',
  code: new TextEncoder().encode(source),
  cssModules: { pattern: '[hash]_[local]' },
  minify: true,
}).code.toString()

/**
 * Read the one compiled ::backdrop rule.
 * @returns selector and declaration block, exactly as emitted.
 */
function backdropRule(): { selector: string; body: string } {
  const match = /([^{}]*::backdrop[^{}]*)\{([^{}]*)\}/.exec(compiled)
  if (match === null) throw new Error('compiled stylesheet lost the brand-sweep ::backdrop rule')
  return { selector: match[1]!.trim(), body: match[2]! }
}

describe('sweep popover backdrop drag region', () => {
  it('operator can drag the window while the sweep popover is open', () => {
    // Given: the module compiled by the same CSS Modules transform as lib/client.js.
    // When: the emitted backdrop rule is inspected.
    const { selector, body } = backdropRule()
    const declarations = body.split(';').map((entry) => entry.trim()).filter((entry) => entry.length > 0)
    // Then: it resets both spellings with authority, so neither the host's
    // `-webkit-app-region: no-drag` nor an inherited value can survive.
    expect(selector.replace(/"/g, '')).toBe('[data-dsh-part=brand-sweep]::backdrop')
    expect(declarations).toContain('-webkit-app-region:initial!important')
    expect(declarations).toContain('app-region:initial!important')
    expect(declarations.every((entry) => entry.endsWith('!important'))).toBe(true)
    expect(declarations.some((entry) => entry.includes('drag'))).toBe(false)
  })

  it('operator keeps every other drag region and popover untouched', () => {
    // Given: the compiled stylesheet.
    // When: every backdrop rule is counted.
    const backdropRules = compiled.match(/::backdrop/g) ?? []
    const { selector } = backdropRule()
    // Then: exactly one backdrop is reset, and only the plugin's own part id
    // is named — no body-wide, root or generic popover/dialog selector.
    expect(backdropRules).toHaveLength(1)
    expect(selector).not.toMatch(/body|#root|:not\(|:where\(|:is\(|\*|\./)
    const part = selector.slice(0, selector.indexOf('::backdrop')).replace(/"/g, '')
    document.body.innerHTML = [
      '<div id="root"></div>',
      '<div popover="manual" data-dsh-part="brand-sweep"></div>',
      '<div popover="manual" data-dsh-part="other"></div>',
    ].join('')
    expect(document.querySelectorAll(part)).toHaveLength(1)
    expect(document.querySelector(part)?.getAttribute('data-dsh-part')).toBe('brand-sweep')
    document.body.innerHTML = ''
  })
})