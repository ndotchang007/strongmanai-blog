/**
 * Clean article addresses on static hosting. /my-article has no file of its own, so the
 * host serves 404.html, which opens post.html; post.html then puts the address back.
 */
(function () {
  var KEY = 'strongman_blog_path';
  var SITES = window.SITES;
  var path = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  var rest = location.search + location.hash;

  if (path === '/post') {
    var article = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (article) history.replaceState(null, '', article + rest);
    return;
  }

  var ON_WWW = /^\/(login|signup|verify-email|forgot-password|reset-password|about|legal)$/;
  if (ON_WWW.test(path)) location.replace(SITES.www + path + rest);
  else if (path === '/blog') location.replace('/' + rest);
  else if (/^\/blog\/[^/]+$/.test(path)) location.replace(path.slice(5) + rest);
  else if (/^\/[^/]+$/.test(path)) {
    sessionStorage.setItem(KEY, path);
    location.replace('/post.html' + rest);
  }
})();
