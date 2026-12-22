import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const BOOTSTRAP_HOOK = '<!-- DEVFOLIO_PROFILE_BOOTSTRAP_HOOK -->'

function profileBootstrapEarlyFetchPlugin() {
  return {
    name: 'profile-bootstrap-early-fetch',
    transformIndexHtml(html, ctx) {
      const mode = ctx.server?.config?.mode || process.env.NODE_ENV || 'production'
      const env = loadEnv(mode, process.cwd(), '')
      const apiBase = JSON.stringify(env.VITE_API_URL || 'http://127.0.0.1:8000/api')
      const script = `<script>
(function(){
  var API_BASE=${apiBase};
  var root=API_BASE.replace(/\\/+$/, '');
  var url=root+'/profile/bootstrap/';
  window.__DEVFOLIO_PROFILE_BOOTSTRAP__=fetch(url,{credentials:'omit',headers:{Accept:'application/json'}})
    .then(function(r){return r.ok?r.json():null;})
    .then(function(d){
      if(d&&d.avatar_lcp_url){
        var l=document.createElement('link');
        l.rel='preload';l.as='image';l.href=d.avatar_lcp_url;
        document.head.appendChild(l);
      }
      return d;
    })
    .catch(function(){return null;});
})();
</script>`
      return html.replace(BOOTSTRAP_HOOK, script)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), profileBootstrapEarlyFetchPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})