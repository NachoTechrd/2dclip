const filmGrid = document.getElementById('films');
function totalStorySeconds(takes) {
    return Math.round(takes.reduce((sum,take) => sum+take.ms,0)/1000);
}
for (const {key,title,takes} of STORY_CATALOG) {
    const link = document.createElement('a');
    link.className = 'film-item';
    link.href = '?historia='+key;
    link.dataset.key = key;
    const cover = new Image();
    cover.loading = 'lazy';
    cover.src = '/assets/stories/'+key+'/1.webp';
    cover.alt = '';
    const name = document.createElement('strong');
    name.textContent = title;
    const duration = document.createElement('small');
    duration.textContent = totalStorySeconds(takes)+' s';
    link.append(cover,name,duration);
    filmGrid.append(link);
}
function showFilm() {
    const key = new URLSearchParams(location.search).get('historia');
    const story = STORY_CATALOG.find(s=>s.key===key) || STORY_CATALOG[0];
    const file = STORY_FILMS[story.key];
    const player = document.getElementById('film');
    player.pause();
    player.poster = '/assets/stories/'+story.key+'/1.webp';
    const preview = document.getElementById('scene-preview');
    player.hidden = !file;
    preview.hidden = Boolean(file);
    if (file) {
        preview.removeAttribute('src');
        player.src = file;
    } else {
        player.removeAttribute('src');
        player.load();
        preview.src = '/render?demo='+story.key;
    }
    document.getElementById('film-title').textContent = story.title;
    document.getElementById('film-logline').textContent = story.takes[0].text;
    document.getElementById('film-meta').textContent = totalStorySeconds(story.takes)+' s · Cuatro escenas';
    document.title = story.title+' · 2DClip';
    const download = document.getElementById('film-download');
    download.hidden = !file;
    if (file) download.href = file.replace('/video/upload/','/video/upload/fl_attachment/');
    document.getElementById('film-edit').href = '/studio?historia='+story.key;
    for (const item of filmGrid.children) item.setAttribute('aria-current',String(item.dataset.key===story.key));
}
filmGrid.addEventListener('click',event=>{
    const link = event.target.closest('a');
    if(!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState(null,'',link.href);
    showFilm();
    window.scrollTo({top:0});
});
window.addEventListener('popstate',showFilm);
showFilm();
