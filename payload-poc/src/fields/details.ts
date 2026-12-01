import type { Field } from 'payload'

/** Label/value pairs, e.g. bank details or contact lines. */
export const details = (name = 'details'): Field => ({
  name,
  type: 'array',
  labels: { singular: 'Line', plural: 'Lines' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'value', type: 'text', required: true },
      ],
    },
  ],
})
