import type { Block } from 'payload'
import { eyebrow } from '@/fields/eyebrow'

export const MissionBlock: Block = {
  slug: 'mission',
  interfaceName: 'MissionBlock',
  labels: { singular: 'Mission statement', plural: 'Mission statements' },
  fields: [
    eyebrow,
    { name: 'heading', type: 'text', required: true },
    { name: 'text', type: 'textarea' },
    { name: 'quote', type: 'text' },
  ],
}
