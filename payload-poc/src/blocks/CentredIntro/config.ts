import type { Block } from 'payload'
import { links } from '@/fields/link'
import { details } from '@/fields/details'

export const CentredIntroBlock: Block = {
  slug: 'centredIntro',
  interfaceName: 'CentredIntroBlock',
  labels: { singular: 'Centred intro', plural: 'Centred intros' },
  fields: [
    { name: 'heading', type: 'text', required: true },
    { name: 'text', type: 'textarea' },
    details(),
    links('buttons'),
  ],
}
