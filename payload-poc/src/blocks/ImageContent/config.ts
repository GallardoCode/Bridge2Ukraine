import type { Block } from 'payload'
import { details } from '@/fields/details'
import { eyebrow } from '@/fields/eyebrow'

export const ImageContentBlock: Block = {
  slug: 'imageContent',
  interfaceName: 'ImageContentBlock',
  labels: { singular: 'Image with text', plural: 'Images with text' },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media', required: true },
    eyebrow,
    { name: 'heading', type: 'text', required: true },
    { name: 'intro', type: 'richText' },
    { name: 'detailsIntro', type: 'text', admin: { description: 'Line above the details, e.g. "Get in touch with us:"' } },
    details(),
    {
      type: 'row',
      fields: [
        {
          name: 'detailsStyle',
          type: 'select',
          defaultValue: 'card',
          options: [
            { label: 'Bordered card', value: 'card' },
            { label: 'Plain', value: 'plain' },
          ],
        },
        { name: 'boxed', type: 'checkbox', defaultValue: false, admin: { description: 'Tinted panel behind the text.' } },
        { name: 'centred', type: 'checkbox', defaultValue: true, admin: { description: 'Centre the text vertically against the image.' } },
      ],
    },
    { name: 'body', type: 'richText' },
  ],
}
