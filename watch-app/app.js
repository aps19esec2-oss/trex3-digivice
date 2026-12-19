import { loadState, saveState } from './utils/bridge'

App({
  globalData: {
    state: null,
  },
  onCreate() {
    this.globalData.state = loadState()
  },
  onDestroy() {
    if (this.globalData.state) {
      saveState(this.globalData.state)
    }
  },
})
