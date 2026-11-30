import { createRouter, createWebHashHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/discover' },
    { path: '/discover', component: () => import('./views/Discover.vue') },
    { path: '/recommend', component: () => import('./views/Recommend.vue') },
    { path: '/search', component: () => import('./views/Search.vue') },
    { path: '/playlists', component: () => import('./views/Playlists.vue') },
    { path: '/playlists/:id', component: () => import('./views/PlaylistDetail.vue') },
    { path: '/favorites', component: () => import('./views/Favorites.vue') },
    { path: '/recent', component: () => import('./views/Recent.vue') },
    { path: '/downloads', component: () => import('./views/Downloads.vue') },
    { path: '/space/:mid', component: () => import('./views/Space.vue') },
    { path: '/settings', component: () => import('./views/Settings.vue') }
  ]
})
