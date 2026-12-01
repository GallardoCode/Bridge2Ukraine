import type { Block } from 'payload'

export const PartnerLogosBlock: Block = {
  slug: 'partners',
  interfaceName: 'PartnerLogosBlock',
  labels: { singular: 'Partner logos', plural: 'Partner logos' },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'partners', type: 'relationship', relationTo: 'partners', hasMany: true, required: true },
  ],
}
