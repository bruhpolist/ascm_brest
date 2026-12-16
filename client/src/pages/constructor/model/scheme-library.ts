import { isSchemeDocument, type ConstructorSchemeDocument } from '../../../shared/ui/scheme-elements'

export const SCHEME_LIBRARY_KEY = 'ascm:constructor:library:v1'
export function readSchemeLibrary(): ConstructorSchemeDocument[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SCHEME_LIBRARY_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((item): item is ConstructorSchemeDocument => isSchemeDocument(item) && typeof item.schemeId === 'string') : []
  } catch { return [] }
}
export function storeLibraryDocument(document: ConstructorSchemeDocument) {
  const documents = readSchemeLibrary()
  const next = documents.some(item => item.schemeId === document.schemeId)
    ? documents.map(item => item.schemeId === document.schemeId ? document : item)
    : [...documents, document]
  localStorage.setItem(SCHEME_LIBRARY_KEY, JSON.stringify(next))
  return next
}
