const sources = {
  alice: 'Lewis Carroll · Alice’s Adventures in Wonderland',
  sherlock: 'Arthur Conan Doyle · The Adventures of Sherlock Holmes',
  pride: 'Jane Austen · Pride and Prejudice'
};
const key = '200wpm-quote-favorites-v1';

export function mountQuoteLibrary(root, choose) {
  const toolbar = root.querySelector('.lab-body [data-setting=quoteSize]')?.closest('label');
  if (!toolbar) return;
  const container = document.createElement('div');
  container.dataset.modes = 'quote';
  container.className = 'quote-library-trigger';
  container.innerHTML = '<button type="button">Browse quotes</button>';
  toolbar.after(container);
  const dialog = document.createElement('dialog');
  dialog.className = 'quote-library';
  dialog.setAttribute('aria-labelledby', 'quote-library-title');
  dialog.innerHTML = `<header><h2 id="quote-library-title">Quote library</h2><button type="button" data-close>Close</button></header>
 <div class="quote-library-filters"><label>Search quotes <input type="search" placeholder="Words, title or author"></label>
 <label>Book <select><option value="">All books</option></select></label>
 <label><input type="checkbox"> Favorites only</label></div>
 <p role="status"></p><div class="quote-library-results"></div><button type="button" data-more hidden>Show more</button>`;
  const [search, favoritesOnly] = dialog.querySelectorAll('input');
  const select = dialog.querySelector('select');
  for (const [id, name] of Object.entries(sources)) select.add(new Option(name, id));
  const results = dialog.querySelector('.quote-library-results');
  const status = dialog.querySelector('[role=status]');
  const more = dialog.querySelector('[data-more]');
  let quotes = null,
    limit = 12;
  let favorites = new Set();
  try {
    favorites = new Set(JSON.parse(localStorage.getItem(key)) || []);
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  function render() {
    if (!quotes) return;
    const query = search.value.trim().toLocaleLowerCase();
    const matches = quotes.filter(
      row =>
        (!select.value || row.source === select.value) &&
        (!favoritesOnly.checked || favorites.has(row.id)) &&
        row.search.includes(query)
    );
    status.textContent = matches.length
      ? matches.length.toLocaleString() + ' passages'
      : 'No matching passages';
    const rows = document.createDocumentFragment();
    for (const row of matches.slice(0, limit)) {
      const article = document.createElement('article');
      const passage = document.createElement('p');
      passage.textContent = row.text;
      const author = document.createElement('small');
      author.textContent = sources[row.source];
      const type = document.createElement('button');
      type.textContent = 'Type this quote';
      type.addEventListener('click', () => {
        dialog.close();
        choose(row.text, row.source);
      });
      const favorite = document.createElement('button');
      const update = () => {
        const saved = favorites.has(row.id);
        favorite.textContent = saved ? 'Saved' : 'Favorite';
        favorite.setAttribute('aria-pressed', String(saved));
      };
      update();
      favorite.addEventListener('click', () => {
        if (favorites.has(row.id)) favorites.delete(row.id);
        else favorites.add(row.id);
        try {
          localStorage.setItem(key, JSON.stringify([...favorites]));
        } catch {
          /* storage unavailable or full: keep running with in-memory state */
        }
        update();
        if (favoritesOnly.checked) render();
      });
      const actions = document.createElement('div');
      actions.append(type, favorite);
      article.append(author, passage, actions);
      rows.append(article);
    }
    results.replaceChildren(rows);
    more.hidden = matches.length <= limit;
  }
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  for (const [control, event] of [
    [search, 'input'],
    [select, 'change'],
    [favoritesOnly, 'change']
  ])
    control.addEventListener(event, () => {
      limit = 12;
      render();
    });
  more.addEventListener('click', () => {
    const previous = limit;
    limit += 12;
    render();
    results.children[previous]?.querySelector('button')?.focus();
  });
  container.firstElementChild.addEventListener('click', async () => {
    dialog.showModal();
    if (!quotes) {
      status.textContent = 'Loading quotes…';
      try {
        const response = await fetch('/assets/literary-corpus.json');
        if (!response.ok) throw Error('Quote library unavailable');
        quotes = (await response.json())
          .filter(row => row.pool === 'practice' && sources[row.source] && row.text.length <= 650)
          .map(row => ({
            ...row,
            search: (sources[row.source] + ' ' + row.text).toLocaleLowerCase()
          }));
      } catch {
        status.textContent = 'The quotes could not load. Close and reopen to retry.';
        return;
      }
    }
    render();
  });
  root.append(dialog);
}
