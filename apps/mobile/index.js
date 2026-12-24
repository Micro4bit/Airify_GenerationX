import { registerRootComponent } from 'expo'
import HostApp from './HostApp'
const App =
  __DEV__ && process.env.EXPO_PUBLIC_AIRIFY_OFFLINE === '1'
    ? require('./App').default
    : HostApp
registerRootComponent(App)
