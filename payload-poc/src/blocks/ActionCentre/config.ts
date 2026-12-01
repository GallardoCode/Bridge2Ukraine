import type { Block } from 'payload'
import { link, links } from '@/fields/link'
import { eyebrow } from '@/fields/eyebrow'

export const ActionCentreBlock: Block = {
  slug: 'actionCentre',
  interfaceName: 'ActionCentreBlock',
  labels: { singular: 'Ways to help', plural: 'Ways to help' },
  fields: [
    {
      name: 'anchor',
      type: 'text',
      admin: { description: 'Optional id so buttons can link here, e.g. "donate" for #donate.' },
    },
    eyebrow,
    { name: 'heading', type: 'text', required: true },
    {
      name: 'cards',
      type: 'array',
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'body', type: 'richText' },
        { name: 'perks', type: 'richText', admin: { description: 'Optional boxed highlights.' } },
        link('link', { label: 'Button' }),
      ],
    },
    {
      name: 'banner',
      type: 'group',
      fields: [
        { name: 'title', type: 'text' },
        { name: 'text', type: 'textarea' },
        links('buttons'),
      ],
    },
  ],
}
