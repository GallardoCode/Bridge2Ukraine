import type { Block } from 'payload'
import { eyebrow } from '@/fields/eyebrow'

export const WorkGalleryBlock: Block = {
  slug: 'workGallery',
  interfaceName: 'WorkGalleryBlock',
  labels: { singular: 'Text with photo grid', plural: 'Text with photo grids' },
  fields: [
    eyebrow,
    { name: 'heading', type: 'text', required: true },
    { name: 'body', type: 'richText' },
    { name: 'images', type: 'upload', relationTo: 'media', hasMany: true },
  ],
}
