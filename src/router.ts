import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import RepoView from './views/RepoView.vue'
import AboutView from './views/AboutView.vue'
import SettingsView from './views/SettingsView.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomeView, meta: { title: 'GHLinker' } },
    { path: '/repo/:owner/:repo', component: RepoView, props: true, meta: { title: 'Release' } },
    { path: '/about', component: AboutView, meta: { title: '关于' } },
    { path: '/settings', component: SettingsView, meta: { title: '设置' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

export default router
