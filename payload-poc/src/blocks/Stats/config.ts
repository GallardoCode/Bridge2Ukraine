import type { Block } from 'payload'
import { eyebrow } from '@/fields/eyebrow'

export const StatsBlock: Block = {
  slug: 'stats',
  interfaceName: 'StatsBlock',
  labels: { singular: 'Journey stats', plural: 'Journey stats' },
  fields: [
    eyebrow,
    { name: 'heading', type: 'text', required: true },
    { name: 'lead', type: 'textarea' },
    { name: 'mapImage', type: 'upload', relationTo: 'media' },
    {
      name: 'items',
      type: 'array',
      labels: { singular: 'Stat', plural: 'Stats' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'value', type: 'text', required: true },
            { name: 'label', type: 'text', required: true },
          ],
        },
        { name: 'description', type: 'text' },
        { name: 'highlight', type: 'checkbox', defaultValue: false },
      ],
    },
  ],
}
