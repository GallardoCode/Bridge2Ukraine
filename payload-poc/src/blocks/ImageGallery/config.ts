import type { Block } from 'payload'

export const ImageGalleryBlock: Block = {
  slug: 'imageGallery',
  interfaceName: 'ImageGalleryBlock',
  labels: { singular: 'Image gallery', plural: 'Image galleries' },
  fields: [{ name: 'images', type: 'upload', relationTo: 'media', hasMany: true, required: true }],
}
