import type { Block } from 'payload'

export const StoriesMosaicBlock: Block = {
  slug: 'storiesMosaic',
  interfaceName: 'StoriesMosaicBlock',
  labels: { singular: 'Stories mosaic', plural: 'Stories mosaics' },
  fields: [
    { name: 'heading', type: 'text', required: true },
    {
      name: 'stories',
      type: 'relationship',
      relationTo: 'stories',
      hasMany: true,
      required: true,
      admin: { description: 'Pick stories and drag to set their order in the grid.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'initialCount',
          type: 'number',
          defaultValue: 7,
          min: 1,
          admin: { description: 'Stories shown before "View all" is clicked.' },
        },
        { name: 'buttonLabel', type: 'text', defaultValue: 'View All Stories' },
      ],
    },
  ],
}
