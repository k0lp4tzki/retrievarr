/**
 * Light, dark, or as the system has it. Runs before the first paint, so that nobody sees a white flash in
 * a dark room. That is why it is a file of its own and not a module like the others.
 */
{
  const system = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const chosen = localStorage.getItem('retrievarr-theme');
    document.documentElement.dataset.theme = chosen === 'light' || chosen === 'dark' ? chosen : system.matches ? 'dark' : 'light';
  };
  apply();
  system.addEventListener('change', apply);
  // Someone has chosen something, here or in another tab.
  window.addEventListener('storage', apply);
}
