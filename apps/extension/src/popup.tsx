import '@fontsource-variable/familjen-grotesk'
import '@alffy-pass/ui/styles.css'
import './popup.css'
import { App } from '@alffy-pass/ui'
import { createRoot } from 'react-dom/client'
import { copy, popupVault } from './popup-vault.ts'
import { currentSite } from './site.ts'

const site = await currentSite(popupVault, copy).catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <App vault={popupVault} server="https://api.alfinega.com/pass" lockAfterMs={5 * 60_000} copy={copy} site={site} />,
)
