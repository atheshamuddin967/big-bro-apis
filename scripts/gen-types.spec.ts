import { render, ENUMS } from './gen-types'

describe('gen-types', () => {
  const output = render()

  it('emits a header banner', () => {
    expect(output.startsWith('// AUTO-GENERATED')).toBe(true)
  })

  it.each(Object.keys(ENUMS))('emits enum %s', (name) => {
    expect(output).toContain(`export const ${name} = {`)
    expect(output).toContain(`export type ${name} =`)
  })

  it('emits every enum member', () => {
    for (const [name, members] of Object.entries(ENUMS)) {
      for (const member of members) {
        expect(output).toContain(`${member}: '${member}',`)
        expect(output).toContain(`'${member}'`)
        void name
      }
    }
  })

  it('emits the DTO contract block', () => {
    expect(output).toContain('export interface BookingQuoteRequest {')
    expect(output).toContain('export interface BookingPricingBreakdown {')
  })
})
