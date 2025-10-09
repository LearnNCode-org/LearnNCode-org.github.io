const grid = document.getElementById('blog-grid');
const emptyState = document.getElementById('empty-state');
const filterButtons = Array.from(document.querySelectorAll('.filter-button'));

let posts = [];
let activeFilter = 'all';

async function loadPosts() {
  try {
    const response = await fetch('assets/data/blogs.json');
    if (!response.ok) {
      throw new Error(`Failed to load blog data: ${response.status}`);
    }
    posts = await response.json();
    renderPosts();
  } catch (error) {
    console.error(error);
    grid.innerHTML = '';
    const errorCard = document.createElement('div');
    errorCard.className = 'empty-state';
    errorCard.innerHTML = `
      <h3>Unable to load stories</h3>
      <p>Please refresh the page or <a href="mailto:contact@learnncode.org">let us know</a> so we can fix it quickly.</p>
    `;
    grid.appendChild(errorCard);
  }
}

function renderPosts() {
  grid.innerHTML = '';

  const filtered = posts.filter((post) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'ai') {
      return post.topics?.includes('ai');
    }
    if (activeFilter === 'unplugged') {
      return post.topics?.includes('unplugged');
    }
    return post.level === activeFilter;
  });

  if (filtered.length === 0) {
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;

  filtered.forEach((post) => {
    const card = document.createElement('article');
    card.className = 'blog-card';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = formatTag(post.level, post.topics);

    card.innerHTML = `
      <h3>${post.title}</h3>
      <p>${post.summary}</p>
      <div class="blog-meta">
        <span><i class="bi bi-person"></i> ${post.author}</span>
        <span><i class="bi bi-calendar"></i> ${post.date}</span>
        <span><i class="bi bi-clock"></i> ${post.readTime}</span>
      </div>
      <a class="btn btn-secondary" href="${post.url}">Start learning</a>
    `;

    card.insertBefore(tag, card.firstChild);
    grid.appendChild(card);
  });
}

function formatTag(level, topics = []) {
  if (level === 'beginner') return 'Beginner friendly';
  if (level === 'intermediate') return 'Level up';
  if (level === 'advanced') return 'Advanced makers';
  if (topics.includes('ai')) return 'AI Spotlight';
  return 'Learning library';
}

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    filterButtons.forEach((btn) => btn.classList.remove('active'));
    button.classList.add('active');
    activeFilter = button.dataset.filter ?? 'all';
    renderPosts();
  });
});

loadPosts();
