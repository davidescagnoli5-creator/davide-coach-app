package expo.modules.notifx

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Serve solo a far includere il modulo nell'app: il lavoro è nel servizio e nel ricevitore dichiarati nel manifest.
class NotifxModule : Module() {
  override fun definition() = ModuleDefinition { Name("Notifx") }
}
