import type { Page } from '@/payload-types'

/** One entry of a page's Layout: a union of every block type, discriminated by blockType. */
export type LayoutBlock = NonNullable<Page['layout']>[number]
