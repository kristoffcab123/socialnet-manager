const { createClient } = supabase;
const SUPABASE_URL = 'https://vhnuiwziezdjjckfuecb.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LNSGOvMZEEW3J_0bAZ62Rw_DpIux-WE';
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let currentProfileId = null;

// --- HELPERS ---
function setStatus(msg, isError = false) {
    const el = document.getElementById('status-message');
    el.textContent = msg;
    el.style.color = isError ? 'red' : 'inherit';
}

function clearCentrePanel() {
    document.getElementById('profile-pic').src = 'resources/images/default.png';
    document.getElementById('profile-name').textContent = 'No Profile Selected';
    document.getElementById('profile-status').textContent = '--';
    document.getElementById('profile-quote').textContent = '"---"';
    document.getElementById('friends-list').innerHTML = '';
    currentProfileId = null;
}

// --- CORE FUNCTIONS ---
async function loadProfileList() {
    const { data, error } = await db.from('profiles').select('id, name').order('name');
    if (error) return setStatus("Error loading profiles", true);

    const list = document.getElementById('profile-list');
    list.innerHTML = data.map(p => 
        `<div class="profile-item" data-id="${p.id}" onclick="selectProfile('${p.id}')">${p.name}</div>`
    ).join('');
}

async function selectProfile(id) {
    currentProfileId = id;
    
    // UI Highlight
    document.querySelectorAll('.profile-item').forEach(el => 
        el.classList.toggle('active', el.dataset.id === id));

    const { data: profile } = await db.from('profiles').select('*').eq('id', id).single();
    
    // Fetch friends - we need to get the names of the friends
    const { data: friendsData } = await db.from('friends')
        .select(`friend_id, profiles!friends_friend_id_fkey(name)`)
        .eq('profile_id', id);

    document.getElementById('profile-name').textContent = profile.name;
    document.getElementById('profile-pic').src = profile.picture || 'resources/images/default.png';
    document.getElementById('profile-status').textContent = profile.status || 'No status set';
    document.getElementById('profile-quote').textContent = profile.quote ? `"${profile.quote}"` : '"---"';
    
    const friendList = document.getElementById('friends-list');
    friendList.innerHTML = friendsData.length ? 
        friendsData.map(f => `<div class="p-2 border-bottom small">${f.profiles.name}</div>`).join('') :
        '<div class="p-2 text-muted small">No friends yet</div>';

    setStatus(`Viewing ${profile.name}`);
}

async function addProfile() {
    const name = document.getElementById('input-name').value.trim();
    if (!name) return setStatus("Enter a name", true);

    const { data, error } = await db.from('profiles').insert({ name }).select().single();
    if (error) return setStatus(error.message, true);

    document.getElementById('input-name').value = '';
    await loadProfileList();
    selectProfile(data.id);
}

async function lookUpProfile() {
    const name = document.getElementById('input-lookup').value.trim();
    const { data } = await db.from('profiles').select('id').ilike('name', `%${name}%`).limit(1);
    if (data.length) selectProfile(data[0].id);
    else setStatus("Profile not found", true);
}

async function updateField(field, inputId, elementId) {
    if (!currentProfileId) return setStatus("Select a profile first", true);
    const value = document.getElementById(inputId).value.trim();
    
    const { error } = await db.from('profiles').update({ [field]: value }).eq('id', currentProfileId);
    if (error) return setStatus("Update failed", true);

    if (elementId === 'profile-pic') document.getElementById(elementId).src = value;
    else document.getElementById(elementId).textContent = field === 'quote' ? `"${value}"` : value;
    
    document.getElementById(inputId).value = '';
    setStatus(`${field} updated!`);
}

async function addFriend() {
    const name = document.getElementById('input-friend').value.trim();
    const { data: friend } = await db.from('profiles').select('id').eq('name', name).single();
    
    if (!friend) return setStatus("User not found", true);
    
    await db.from('friends').insert({ profile_id: currentProfileId, friend_id: friend.id });
    selectProfile(currentProfileId);
}

// --- INITIALIZE ---
document.addEventListener('DOMContentLoaded', () => {
    loadProfileList();

    document.getElementById('btn-add').onclick = addProfile;
    document.getElementById('btn-lookup').onclick = lookUpProfile;
    document.getElementById('btn-status').onclick = () => updateField('status', 'input-status', 'profile-status');
    document.getElementById('btn-quote').onclick = () => updateField('quote', 'input-quote', 'profile-quote');
    document.getElementById('btn-picture').onclick = () => updateField('picture', 'input-picture', 'profile-pic');
    document.getElementById('btn-add-friend').onclick = addFriend;
    document.getElementById('btn-delete').onclick = async () => {
        if (!currentProfileId || !confirm("Delete profile?")) return;
        await db.from('profiles').delete().eq('id', currentProfileId);
        clearCentrePanel();
        loadProfileList();
    };
});