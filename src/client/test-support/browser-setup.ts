import { initI18n } from '../i18n'
import { sourceCatalogues } from '../i18n/source-catalogues'

// App failures carry their English text from the catalogue, as they do after
// the app boots, so browser tests load it the same way page tests do.
await initI18n({ locale: 'en', catalogues: sourceCatalogues })
