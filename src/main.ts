import { createApp } from 'vue'
import { createPinia } from 'pinia'

// WinUI 3 风格组件库（FluereVue，含设计令牌与控件样式）
import '@fluere-vue/ui/style.css'
import './styles/theme.css'
import App from './App.vue'
import { router } from './router'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
