import { loadState, flushAppState, stopVibe } from './utils/bridge'

App({
  globalData: {
    state: null,
  },
  onCreate() {
    this.globalData.state = loadState()
  },
  onDestroy() {
    stopVibe()
    if (this.globalData.state) {
      flushAppState(this.globalData.state)
    }
  },
})
