import type { Block } from 'payload'
import { links } from '@/fields/link'

export const ButtonRowBlock: Block = {
  slug: 'buttonRow',
  interfaceName: 'ButtonRowBlock',
  labels: { singular: 'Button row', plural: 'Button rows' },
  fields: [
    { name: 'intro', type: 'text' },
    links('buttons'),
    { name: 'divider', type: 'checkbox', defaultValue: false, admin: { description: 'Thin line above the row.' } },
  ],
}
