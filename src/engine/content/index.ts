import { buildContent } from './build'
import { era1 } from './era1'
import { era2 } from './era2'
import { era3 } from './era3'

export const eraDefs = [era1, era2, era3]

export const content = buildContent(...eraDefs)

export { buildContent }
export { explorableResourceIds, isEraCleared, revealedResourceIds } from './helpers'
