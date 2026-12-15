import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, getToken, saveToken } from './api'
import './App.css'

const navigation = [
  { id: 'discover', label: 'Discover', icon: '⌂' },
  { id: 'circles', label: 'Circles', icon: '◉' },
  { id: 'challenge', label: 'Challenge', icon: '✳' },
  { id: 'discussions', label: 'Discussions', icon: '◌' },
  { id: 'journal', label: 'My journal', icon: '▤' },
  { id: 'marketplace', label: 'Marketplace', icon: '⌑' },
]

const categories = ['Creative practice', 'Crafts', 'Art & design', 'Food', 'Outdoors', 'Other']

function initials(name = 'Maker') {
  return name.split(/[\s-]+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function dateLabel(value) {
  if (!value) return 'Just now'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Just now'
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function monthLabel(value) {
  const date = new Date(`${value}-01T00:00:00`)
  return Number.isNaN(date.getTime())
    ? 'THIS MONTH'
    : date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }).toUpperCase()
}

function writingNudges(note) {
  const subject = note.category || 'your practice'
  return [
    `What felt rewarding about ${subject.toLowerCase()} today?`,
    'What is one small thing you would like to try next time?',
  ]
}

function App() {
  const [view, setView] = useState('discover')
  const [user, setUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [authMode, setAuthMode] = useState(null)
  const [stories, setStories] = useState([])
  const [discussions, setDiscussions] = useState([])
  const [products, setProducts] = useState([])
  const [circles, setCircles] = useState([])
  const [selectedCircle, setSelectedCircle] = useState(null)
  const [currentChallenge, setCurrentChallenge] = useState(null)
  const [notes, setNotes] = useState([])
  const [apiState, setApiState] = useState('checking')
  const [googleEnabled, setGoogleEnabled] = useState(false)
  const [notice, setNotice] = useState('')
  const [compose, setCompose] = useState(null)
  const [storySearch, setStorySearch] = useState('')
  const [discussionSearch, setDiscussionSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [circleSearch, setCircleSearch] = useState('')
  const [openDiscussion, setOpenDiscussion] = useState('')
  const [replyTarget, setReplyTarget] = useState(null)
  const notificationTimer = useRef(null)

  const notify = useCallback((message) => {
    setNotice(message)
    window.clearTimeout(notificationTimer.current)
    notificationTimer.current = window.setTimeout(() => setNotice(''), 3500)
  }, [])

  useEffect(() => () => window.clearTimeout(notificationTimer.current), [])

  useEffect(() => {
    let active = true
    async function initialize() {
      const hash = new URLSearchParams(window.location.hash.slice(1))
      const authToken = hash.get('authToken')
      if (authToken) {
        saveToken(authToken)
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
      }

      const token = authToken || getToken()
      if (token) {
        try {
          const result = await api.get('/auth/me')
          if (active) setUser(result.user)
        } catch {
          saveToken(null)
        }
      }
      if (active) setAuthChecking(false)

      try {
        const health = await api.get('/health')
        if (active) {
          setApiState(health.database === 'connected' ? 'online' : 'offline')
          setGoogleEnabled(Boolean(health.features?.googleAuth))
        }
      } catch {
        if (active) setApiState('offline')
      }

      const [storyResult, discussionResult, productResult, circleResult, challengeResult] = await Promise.allSettled([
        api.get('/stories'),
        api.get('/discussions'),
        api.get('/products'),
        api.get('/circles'),
        api.get('/challenges/current'),
      ])
      if (!active) return
      if (storyResult.status === 'fulfilled') setStories(storyResult.value.data || [])
      if (discussionResult.status === 'fulfilled') setDiscussions(discussionResult.value.data || [])
      if (productResult.status === 'fulfilled') setProducts(productResult.value.data || [])
      if (circleResult.status === 'fulfilled') setCircles(circleResult.value.data || [])
      if (challengeResult.status === 'fulfilled') setCurrentChallenge(challengeResult.value.data)
    }

    initialize()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!user) {
      setNotes([])
      return
    }
    Promise.allSettled([
      api.get('/notes'),
      api.get('/circles'),
      api.get('/challenges/current'),
    ]).then(([noteResult, circleResult, challengeResult]) => {
      if (noteResult.status === 'fulfilled') setNotes(noteResult.value.data || [])
      else notify(noteResult.reason.message)
      if (circleResult.status === 'fulfilled') setCircles(circleResult.value.data || [])
      if (challengeResult.status === 'fulfilled') setCurrentChallenge(challengeResult.value.data)
    })
  }, [user, notify])

  const visibleStories = useMemo(() => {
    const query = storySearch.trim().toLowerCase()
    return stories.filter((story) => !query
      || `${story.title} ${story.content} ${story.category}`.toLowerCase().includes(query))
  }, [stories, storySearch])

  const visibleDiscussions = useMemo(() => {
    const query = discussionSearch.trim().toLowerCase()
    return discussions.filter((discussion) => !query
      || `${discussion.title} ${discussion.content} ${discussion.category}`.toLowerCase().includes(query))
  }, [discussions, discussionSearch])

  const visibleProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase()
    return products.filter((product) => !query
      || `${product.title} ${product.description} ${product.category}`.toLowerCase().includes(query))
  }, [products, productSearch])

  const visibleCircles = useMemo(() => {
    const query = circleSearch.trim().toLowerCase()
    return circles.filter((circle) => !query
      || `${circle.name} ${circle.description} ${circle.category}`.toLowerCase().includes(query))
  }, [circles, circleSearch])

  async function handleAuth(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const isRegister = authMode === 'register'
    const body = {
      email: form.get('email'),
      password: form.get('password'),
    }
    if (isRegister) {
      body.username = form.get('username')
      body.role = form.get('role')
    }

    try {
      const result = await api.post(`/auth/${isRegister ? 'register' : 'login'}`, body)
      saveToken(result.token)
      setUser(result.user)
      setAuthMode(null)
      notify(`Welcome${result.user.username ? `, ${result.user.username}` : ''}!`)
    } catch (error) {
      notify(error.message)
    }
  }

  function signOut() {
    saveToken(null)
    setUser(null)
    setView('discover')
    notify('You have signed out.')
  }

  async function refreshStories() {
    const result = await api.get('/stories')
    setStories(result.data || [])
  }

  async function refreshDiscussions() {
    const result = await api.get('/discussions')
    setDiscussions(result.data || [])
  }

  async function refreshProducts() {
    const result = await api.get('/products')
    setProducts(result.data || [])
  }

  async function refreshCircles() {
    const result = await api.get('/circles')
    setCircles(result.data || [])
  }

  async function openCircle(circle) {
    try {
      const result = await api.get(`/circles/${circle.id || circle._id}`)
      setSelectedCircle(result.data)
    } catch (error) {
      notify(error.message)
    }
  }

  async function toggleCircleMembership(circle) {
    if (!user) {
      setAuthMode('login')
      return
    }
    if (circle.isCreator && circle.isMember) {
      notify('Circle hosts stay in their circle. You can delete it if it is no longer active.')
      return
    }
    const id = circle.id || circle._id
    try {
      const result = circle.isMember
        ? await api.delete(`/circles/${id}/membership`)
        : await api.post(`/circles/${id}/join`, {})
      setSelectedCircle((current) => current && (current.id || current._id) === id ? result.data : current)
      setCircles((current) => current.map((item) => (item.id || item._id) === id ? result.data : item))
      notify(circle.isMember ? 'You left the circle.' : 'You joined the circle.')
    } catch (error) {
      notify(error.message)
    }
  }

  async function joinChallenge() {
    if (!user) {
      setAuthMode('login')
      return
    }
    try {
      const result = await api.post('/challenges/current/join', {})
      setCurrentChallenge(result.data)
      notify('You joined this month’s challenge.')
    } catch (error) {
      notify(error.message)
    }
  }

  async function submitChallengeProgress(event) {
    event.preventDefault()
    if (!user) {
      setAuthMode('login')
      return
    }
    const form = event.currentTarget
    const content = new FormData(form).get('content')
    try {
      const result = await api.post('/challenges/current/updates', { content })
      setCurrentChallenge(result.data)
      form.reset()
      notify('Your progress is shared.')
    } catch (error) {
      notify(error.message)
    }
  }

  async function handleCompose(event) {
    event.preventDefault()
    if (!user) {
      setCompose(null)
      setAuthMode('login')
      return
    }

    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    const file = form.get('image')
    delete values.image
    try {
      if (file && file.size > 0) {
        const uploaded = await api.upload('/upload/single', file)
        values.imageUrl = uploaded.fileUrl
      }

      if (compose.type === 'story') {
        const result = compose.item
          ? await api.put(`/stories/${compose.item._id}`, values)
          : await api.post('/stories', values)
        if (compose.item) {
          setStories((current) => current.map((story) => story._id === result.data._id ? result.data : story))
        } else {
          await refreshStories()
        }
      } else if (compose.type === 'discussion') {
        const result = compose.item
          ? await api.put(`/discussions/${compose.item._id}`, values)
          : await api.post('/discussions', values)
        if (compose.item) {
          setDiscussions((current) => current.map((discussion) => discussion._id === result.data._id ? result.data : discussion))
        } else {
          await refreshDiscussions()
        }
      } else if (compose.type === 'note') {
        const result = compose.item
          ? await api.put(`/notes/${compose.item._id}`, values)
          : await api.post('/notes', values)
        setNotes((current) => compose.item
          ? current.map((note) => note._id === result.data._id ? result.data : note)
          : [result.data, ...current])
      } else if (compose.type === 'product') {
        if (compose.item) {
          await api.put(`/products/${compose.item._id}`, values)
        } else {
          await api.post('/products', values)
        }
        await refreshProducts()
      } else if (compose.type === 'circle') {
        await api.post('/circles', values)
        await refreshCircles()
      } else if (compose.type === 'circle-post') {
        const result = await api.post(`/circles/${compose.circleId}/posts`, values)
        setSelectedCircle(result.data)
      }
      setCompose(null)
      notify(compose.item ? 'Your changes are saved.' : 'Added to the community.')
    } catch (error) {
      notify(error.message)
    }
  }

  async function toggleLike(story) {
    if (!user) {
      setAuthMode('login')
      return
    }
    try {
      const result = await api.post(`/stories/${story._id}/likes`, {})
      setStories((current) => current.map((item) => item._id === story._id ? result.data : item))
    } catch (error) {
      notify(error.message)
    }
  }

  async function submitComment(event, type, id, parentId = null) {
    event.preventDefault()
    const form = event.currentTarget
    if (!user) {
      setAuthMode('login')
      return
    }
    const text = new FormData(form).get('text')
    try {
      const result = await api.post(`/${type}/${id}/comments`, { text, parentId })
      if (type === 'stories') {
        setStories((current) => current.map((item) => item._id === id ? result.data : item))
      } else {
        setDiscussions((current) => current.map((item) => item._id === id ? result.data : item))
        setReplyTarget(null)
      }
      form.reset()
    } catch (error) {
      notify(error.message)
    }
  }

  async function deleteItem(type, item) {
    if (!window.confirm('Remove this item? This cannot be undone.')) return
    try {
      await api.delete(`/${type}/${item.id || item._id}`)
      if (type === 'stories') setStories((current) => current.filter((entry) => entry._id !== item._id))
      if (type === 'discussions') setDiscussions((current) => current.filter((entry) => entry._id !== item._id))
      if (type === 'notes') setNotes((current) => current.filter((entry) => entry._id !== item._id))
      if (type === 'products') setProducts((current) => current.filter((entry) => entry._id !== item._id))
      if (type === 'circles') {
        setCircles((current) => current.filter((entry) => (entry.id || entry._id) !== (item.id || item._id)))
        setSelectedCircle(null)
      }
      notify('Removed.')
    } catch (error) {
      notify(error.message)
    }
  }

  const openCompose = (type, item = null, extra = {}) => {
    if (!user) {
      setAuthMode('login')
      return
    }
    setCompose({ type, item, ...extra })
  }

  function navigateTo(id) {
    setView(id)
    if (id === 'circles') setSelectedCircle(null)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView('discover') }}>
          <span className="brand-mark">i<span>i</span></span>
          <span className="brand-name">interest<span>inn</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              className={`nav-link ${view === item.id ? 'active' : ''}`}
              key={item.id}
              onClick={() => navigateTo(item.id)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="topbar-actions">
          <span className={`api-indicator ${apiState}`} title={apiState === 'online' ? 'API connected' : 'API status'}>
            <span />
            {apiState === 'online' ? 'Connected' : apiState === 'checking' ? 'Connecting' : 'Offline'}
          </span>
          {user ? (
            <div className="account-menu">
              <span className="avatar avatar-small">{initials(user.username)}</span>
              <span className="account-name">{user.username}</span>
              <button className="text-button" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <button className="button button-dark button-small" onClick={() => setAuthMode('login')}>Sign in</button>
          )}
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Main navigation">
        {navigation.map((item) => (
          <button
            className={view === item.id ? 'active' : ''}
            key={item.id}
            onClick={() => navigateTo(item.id)}
          >
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </button>
        ))}
      </nav>

      {view === 'discover' && (
        <main>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> A little more of what you love</span>
              <h1>Find your people.<br /><em>Follow your curious.</em></h1>
              <p>A welcoming corner of the internet for the things you love making, learning and sharing.</p>
              <div className="hero-actions">
                <button className="button button-dark" onClick={() => document.getElementById('community-feed')?.scrollIntoView({ behavior: 'smooth' })}>
                  Explore the community <span aria-hidden="true">↘</span>
                </button>
                <button className="button button-light" onClick={() => openCompose('story')}>Share your story <span aria-hidden="true">＋</span></button>
              </div>
              <div className="hero-proof">
                <div className="avatar-stack" aria-hidden="true"><i>J</i><i>M</i><i>A</i><i>+</i></div>
                <span>Small steps, shared passions, good company.</span>
              </div>
            </div>
            <div className="hero-art" aria-label="Illustration of creative tools">
              <div className="art-sun" />
              <div className="art-loop loop-one" />
              <div className="art-loop loop-two" />
              <div className="art-flower"><span>✿</span></div>
              <div className="art-card art-card-top"><span>✳</span><small>make time<br />for making</small></div>
              <div className="art-note"><span>today's little win</span><strong>I tried something<br />new 🌱</strong><i>— keep going</i></div>
              <div className="art-sticker">made<br />with care</div>
            </div>
          </section>

          <section className="welcome-strip">
            <div><span className="strip-icon">✳</span><span><strong>{stories.length}</strong> community stories</span></div>
            <div><span className="strip-icon">◌</span><span><strong>{discussions.length}</strong> conversations</span></div>
            <div><span className="strip-icon">◉</span><span><strong>{circles.length}</strong> interest circles</span></div>
            <div><span className="strip-icon">⌑</span><span><strong>{products.length}</strong> handmade finds</span></div>
            <p>There is room for every kind of maker here.</p>
          </section>

          <div className="content-layout" id="community-feed">
            <section className="main-column">
              <div className="section-heading">
                <div><span className="eyebrow">THE COMMUNITY</span><h2>Stories from the studio</h2></div>
                <button className="button button-outline" onClick={() => openCompose('story')}>＋ Share a story</button>
              </div>
              <label className="search-field">
                <span aria-hidden="true">⌕</span>
                <input value={storySearch} onChange={(event) => setStorySearch(event.target.value)} placeholder="Search stories, crafts, ideas..." />
              </label>
              <div className="story-grid">
                {visibleStories.map((story, index) => (
                  <article className={`story-card story-card-${index % 3}`} key={story._id}>
                    {story.imageUrl ? (
                      <img className="story-image" src={story.imageUrl} alt="" loading="lazy" />
                    ) : (
                      <div className={`story-art story-art-${index % 4}`} aria-hidden="true">
                        <span>{['✿', '✳', '◌', '⌁'][index % 4]}</span>
                        <small>{story.category || 'MAKING SOMETHING'}</small>
                      </div>
                    )}
                    <div className="story-body">
                      <div className="story-meta"><span className="category-pill">{story.category || 'Creative practice'}</span><span>{dateLabel(story.createdAt)}</span></div>
                      <h3>{story.title}</h3>
                      <p className="story-excerpt">{story.content}</p>
                      <div className="story-byline">
                        <span className="avatar">{initials(story.author?.username)}</span>
                        <span><strong>{story.author?.username || 'Community maker'}</strong><small>sharing a little progress</small></span>
                        <button className="icon-button like-button" onClick={() => toggleLike(story)} aria-label="Like story">
                          <span>{story.likes?.some((id) => String(id) === user?.id || String(id) === user?._id) ? '♥' : '♡'}</span>{story.likes?.length || 0}
                        </button>
                      </div>
                      <div className="story-comments">
                        {(story.comments || []).slice(-2).map((comment) => (
                          <p key={comment._id}><strong>{comment.author?.username || 'Maker'}:</strong> {comment.text}</p>
                        ))}
                        <form className="inline-reply" onSubmit={(event) => submitComment(event, 'stories', story._id)}>
                          <input name="text" aria-label="Write a comment" placeholder={user ? 'Leave a kind note...' : 'Sign in to leave a note'} />
                          <button aria-label="Send comment" type="submit">↗</button>
                        </form>
                      </div>
                      {user && (story.author?._id === user.id || story.author?._id === user._id) && (
                        <div className="story-owner-actions">
                          <button className="text-link" onClick={() => openCompose('story', story)}>Edit story</button>
                          <button className="delete-link" onClick={() => deleteItem('stories', story)}>Remove story</button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {visibleStories.length === 0 && (
                <EmptyState
                  icon="✿"
                  title={storySearch ? 'Nothing found just yet' : 'Your community starts here'}
                  text={storySearch ? 'Try another search, or explore a different word.' : 'Share a small win, a work in progress, or something you just learned.'}
                  action={!storySearch && <button className="button button-dark" onClick={() => openCompose('story')}>Share the first story</button>}
                />
              )}
            </section>
            <aside className="side-column">
              <div className="side-card journal-promo">
                <div className="side-card-icon">▤</div>
                <span className="eyebrow">A SPACE OF YOUR OWN</span>
                <h3>Little notes.<br />Big ideas.</h3>
                <p>Keep the sketches, thoughts and tiny breakthroughs you want to remember.</p>
                <button className="text-link" onClick={() => setView('journal')}>Open your journal <span>↗</span></button>
                <div className="journal-doodle">✳</div>
              </div>
              <div className="side-card topics-card">
                <div className="side-heading"><h3>Find your kind of people</h3><span>✳</span></div>
                <p>Good things grow when they are shared.</p>
                <div className="topic-list">
                  {['Crochet & yarn', 'Sketchbook club', 'Kitchen experiments', 'Tiny garden things'].map((topic, index) => (
                    <button key={topic} onClick={() => navigateTo('circles')}>
                      <span className={`topic-swatch swatch-${index}`} />{topic}<span className="topic-arrow">↗</span>
                    </button>
                  ))}
                </div>
                <button className="text-link" onClick={() => navigateTo('circles')}>Explore open circles <span>↗</span></button>
                <button className="text-link" onClick={() => setView('discussions')}>Join a conversation <span>↗</span></button>
              </div>
              <div className="side-quote">
                <span>“</span>
                <p>You don't have to be an expert to belong. You just have to be curious.</p>
                <small>THE INTERESTINN WAY</small>
              </div>
            </aside>
          </div>
        </main>
      )}

      {view === 'circles' && (
        <main className="page-main circles-page">
          {selectedCircle ? (
            <>
              <button className="text-link back-link" onClick={() => setSelectedCircle(null)}>← All circles</button>
              <div className="circle-detail-heading">
                <div>
                  <span className="category-pill">{selectedCircle.category}</span>
                  <h1>{selectedCircle.name}</h1>
                  <p>{selectedCircle.description}</p>
                  <span className="circle-host">Hosted by {selectedCircle.createdBy?.username || 'a community maker'} · {selectedCircle.memberCount} members</span>
                </div>
                <div className="circle-actions">
                  {selectedCircle.isMember ? (
                    <button className="button button-outline" onClick={() => openCompose('circle-post', null, { circleId: selectedCircle.id })}>＋ Share with the circle</button>
                  ) : (
                    <button className="button button-dark" onClick={() => toggleCircleMembership(selectedCircle)}>Join this circle <span>↗</span></button>
                  )}
                  {selectedCircle.isMember && !selectedCircle.isCreator && <button className="text-button" onClick={() => toggleCircleMembership(selectedCircle)}>Leave circle</button>}
                  {selectedCircle.isCreator && <button className="delete-link" onClick={() => deleteItem('circles', selectedCircle)}>Delete circle</button>}
                </div>
              </div>
              <div className="circle-feed-heading"><div><span className="eyebrow">THE CIRCLE</span><h2>Little things we’re making</h2></div></div>
              <div className="circle-post-list">
                {(selectedCircle.posts || []).slice().reverse().map((post) => (
                  <article className="circle-post-card" key={post._id}>
                    <span className="avatar">{initials(post.author?.username)}</span>
                    <div><div className="circle-post-meta"><strong>{post.author?.username || 'Maker'}</strong><span>{dateLabel(post.createdAt)}</span></div><p>{post.content}</p></div>
                  </article>
                ))}
                {selectedCircle.posts?.length === 0 && <EmptyState icon="◉" title="A fresh space to share" text="Members can post works in progress, questions, and small wins here." action={!selectedCircle.isMember && <button className="button button-outline" onClick={() => toggleCircleMembership(selectedCircle)}>Join the circle</button>} />}
              </div>
            </>
          ) : (
            <>
              <div className="page-intro">
                <div><span className="eyebrow">SMALL GROUPS, SHARED CURIOSITY</span><h1>Find your kind<br /><em>of people.</em></h1><p>Join an open circle around something you love, or start a new one and make room for others.</p></div>
                <button className="button button-dark" onClick={() => openCompose('circle')}>＋ Start a circle</button>
              </div>
              <label className="search-field page-search"><span aria-hidden="true">⌕</span><input value={circleSearch} onChange={(event) => setCircleSearch(event.target.value)} placeholder="Search interests and circles..." /></label>
              <div className="circle-grid">
                {visibleCircles.map((circle, index) => (
                  <article className={`circle-card circle-card-${index % 4}`} key={circle.id || circle._id}>
                    <div className="circle-card-top"><span className="circle-glyph">{['✿', '⌁', '✳', '◌'][index % 4]}</span><span className="category-pill">{circle.category}</span></div>
                    <h2>{circle.name}</h2><p>{circle.description}</p>
                    <div className="circle-card-meta"><span className="avatar avatar-small">{initials(circle.createdBy?.username)}</span><span>{circle.memberCount} members</span><span>Host: {circle.createdBy?.username || 'Maker'}</span></div>
                    <div className="circle-card-actions">
                      <button className="text-link" onClick={() => openCircle(circle)}>Explore circle <span>↗</span></button>
                      {circle.isCreator ? <span className="host-label">Your circle</span> : (
                        <button className={`button ${circle.isMember ? 'button-outline' : 'button-dark'} button-small`} onClick={() => toggleCircleMembership(circle)}>{circle.isMember ? 'Joined' : 'Join'}</button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {visibleCircles.length === 0 && <EmptyState icon="◉" title={circleSearch ? 'No circles found' : 'Start the first circle'} text={circleSearch ? 'Try another interest or name.' : 'Make an open space for people who love the same things.'} action={<button className="button button-dark" onClick={() => openCompose('circle')}>Create a circle</button>} />}
            </>
          )}
        </main>
      )}

      {view === 'challenge' && (
        <main className="page-main challenge-page">
          <div className="page-intro">
            <div><span className="eyebrow">ONE PROMPT, A WHOLE COMMUNITY</span><h1>A little challenge.<br /><em>A lot of ways to play.</em></h1><p>Make something at your own pace, share what you learn, and cheer on other makers.</p></div>
          </div>
          {currentChallenge ? (
            <>
              <section className="challenge-spotlight">
                <div className="challenge-orbit" aria-hidden="true">✳</div>
                <div className="challenge-copy">
                  <span className="eyebrow">{monthLabel(currentChallenge.month)} · COMMUNITY CHALLENGE</span>
                  <h2>{currentChallenge.title}</h2>
                  <p>{currentChallenge.prompt}</p>
                  <div className="challenge-stats"><span><strong>{currentChallenge.participantCount}</strong> makers joined</span><span><strong>{currentChallenge.updates?.length || 0}</strong> progress notes</span></div>
                  {!user ? (
                    <button className="button button-dark" onClick={() => setAuthMode('login')}>Sign in to join <span>↗</span></button>
                  ) : currentChallenge.hasJoined ? (
                    <form className="challenge-form" onSubmit={submitChallengeProgress}>
                      <label htmlFor="challenge-update">What have you tried so far?</label>
                      <textarea id="challenge-update" name="content" rows="3" maxLength="1200" required placeholder="A tiny experiment, a lesson, or a work in progress..." />
                      <button className="button button-dark" type="submit">Share progress <span>↗</span></button>
                    </form>
                  ) : (
                    <button className="button button-dark" onClick={joinChallenge}>Join this month <span>↗</span></button>
                  )}
                </div>
              </section>
              <div className="challenge-feed-heading"><div><span className="eyebrow">MAKERS IN MOTION</span><h2>Progress, not perfection</h2></div></div>
              <div className="challenge-updates">
                {(currentChallenge.updates || []).slice().reverse().map((update) => (
                  <article className="challenge-update-card" key={update._id}>
                    <span className="avatar">{initials(update.author?.username)}</span>
                    <div><div className="circle-post-meta"><strong>{update.author?.username || 'Maker'}</strong><span>{dateLabel(update.createdAt)}</span></div><p>{update.content}</p></div>
                  </article>
                ))}
                {currentChallenge.updates?.length === 0 && <EmptyState icon="✳" title="Be the first to share progress" text="There’s no right way to take part. Start with one small step." action={!user && <button className="button button-outline" onClick={() => setAuthMode('login')}>Sign in to join</button>} />}
              </div>
            </>
          ) : (
            <EmptyState icon="✳" title="The next prompt is on its way" text="Connect to the community API to load this month’s challenge." />
          )}
        </main>
      )}

      {view === 'discussions' && (
        <main className="page-main">
          <div className="page-intro">
            <div><span className="eyebrow">ASK, ANSWER, LEARN TOGETHER</span><h1>Good questions<br /><em>make good company.</em></h1><p>Share what you're figuring out. Someone here may have been there, too.</p></div>
            <button className="button button-dark" onClick={() => openCompose('discussion')}>＋ Start a discussion</button>
          </div>
          <label className="search-field page-search"><span aria-hidden="true">⌕</span><input value={discussionSearch} onChange={(event) => setDiscussionSearch(event.target.value)} placeholder="Search conversations..." /></label>
          <div className="discussion-list">
            {visibleDiscussions.map((discussion) => (
              <article className="discussion-card" key={discussion._id}>
                <div className="discussion-avatar avatar">{initials(discussion.author?.username)}</div>
                <div className="discussion-content">
                  <div className="story-meta"><span className="category-pill">{discussion.category || 'General'}</span><span>{dateLabel(discussion.createdAt)}</span></div>
                  <h2>{discussion.title}</h2><p>{discussion.content}</p>
                  <div className="discussion-footer">
                    <span>Started by <strong>{discussion.author?.username || 'A community maker'}</strong></span>
                    <button className="text-link" onClick={() => {
                      setOpenDiscussion(openDiscussion === discussion._id ? '' : discussion._id)
                      setReplyTarget(null)
                    }}>
                      {discussion.comments?.length || 0} replies <span>{openDiscussion === discussion._id ? '↑' : '↘'}</span>
                    </button>
                    {user && (discussion.author?._id === user.id || discussion.author?._id === user._id) && (
                      <div className="owner-actions">
                        <button className="text-link" onClick={() => openCompose('discussion', discussion)}>Edit</button>
                        <button className="delete-link" onClick={() => deleteItem('discussions', discussion)}>Remove</button>
                      </div>
                    )}
                  </div>
                  {openDiscussion === discussion._id && (
                    <div className="discussion-replies">
                      {(discussion.comments || []).filter((comment) => !comment.parentId).map((comment) => (
                        <DiscussionThread
                          key={comment._id}
                          comment={comment}
                          comments={discussion.comments || []}
                          onReply={(target) => setReplyTarget({
                            discussionId: discussion._id,
                            parentId: target._id,
                            username: target.author?.username || 'maker',
                          })}
                        />
                      ))}
                      {discussion.comments?.length === 0 && <p className="muted-copy">Be the first to share a helpful thought.</p>}
                      {replyTarget?.discussionId === discussion._id && <div className="replying-to">Replying to {replyTarget.username}<button type="button" onClick={() => setReplyTarget(null)}>Cancel</button></div>}
                      <form className="inline-reply" onSubmit={(event) => submitComment(
                        event,
                        'discussions',
                        discussion._id,
                        replyTarget?.discussionId === discussion._id ? replyTarget.parentId : null
                      )}>
                        <input name="text" aria-label="Write a reply" placeholder={user ? 'Add a thoughtful reply...' : 'Sign in to reply'} />
                        <button aria-label="Send reply" type="submit">↗</button>
                      </form>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
          {visibleDiscussions.length === 0 && <EmptyState icon="◌" title="No conversations yet" text="Ask a question, share a tip, or talk through a tricky first step." action={<button className="button button-dark" onClick={() => openCompose('discussion')}>Start a discussion</button>} />}
        </main>
      )}

      {view === 'journal' && (
        <main className="page-main journal-page">
          <div className="page-intro">
            <div><span className="eyebrow">PRIVATE BY DESIGN</span><h1>A soft place to<br /><em>land your thoughts.</em></h1><p>Your notes are yours alone. Keep the messy drafts and the little things you want to remember.</p></div>
            {user && <button className="button button-dark" onClick={() => openCompose('note')}>＋ New note</button>}
          </div>
          {!user ? (
            <EmptyState icon="▤" title="Your journal is waiting" text="Sign in to start a private collection of notes, ideas and reflections." action={<button className="button button-dark" onClick={() => setAuthMode('login')}>Sign in to continue</button>} />
          ) : (
            <>
              <div className="journal-banner"><span>✳</span><div><strong>Make a little room for noticing.</strong><p>Writing nudges are simple prompts to help you get started; your notes stay private.</p></div><i>✍</i></div>
              <div className="notes-grid">
                {notes.map((note, index) => (
                  <article className={`note-card note-card-${index % 3}`} key={note._id}>
                    <div className="note-topline"><span className="category-pill">{note.category || 'Reflection'}</span><span>{dateLabel(note.updatedAt)}</span></div>
                    <h2>{note.title}</h2><p className="note-content">{note.content || 'A blank page is a good place to begin.'}</p>
                    <div className="note-nudges">
                      <small>A WRITING NUDGE</small>
                      <p>{writingNudges(note)[index % 2]}</p>
                    </div>
                    <div className="note-actions">
                      <button className="text-link" onClick={() => openCompose('note', note)}>Edit note <span>↗</span></button>
                      <button className="delete-link" onClick={() => deleteItem('notes', note)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
              {notes.length === 0 && <EmptyState icon="✎" title="Start with one small thought" text="Save a new idea, a project plan, or what you learned today." action={<button className="button button-dark" onClick={() => openCompose('note')}>Write a note</button>} />}
            </>
          )}
        </main>
      )}

      {view === 'marketplace' && (
        <main className="page-main">
          <div className="page-intro">
            <div><span className="eyebrow">MADE BY OUR COMMUNITY</span><h1>Thoughtful things,<br /><em>made with heart.</em></h1><p>Discover handmade work and creative resources from independent makers.</p></div>
            {user?.role === 'creator' && <button className="button button-dark" onClick={() => openCompose('product')}>＋ List an item</button>}
          </div>
          <label className="search-field page-search"><span aria-hidden="true">⌕</span><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Find something lovely..." /></label>
          <div className="product-grid">
            {visibleProducts.map((product, index) => (
              <article className="product-card" key={product._id}>
                {product.imageUrl ? <img src={product.imageUrl} alt={product.title} loading="lazy" /> : <div className={`product-placeholder product-placeholder-${index % 4}`}><span>{['✿', '⌁', '✳', '◌'][index % 4]}</span><small>{product.category || 'HANDMADE'}</small></div>}
                <div className="product-details">
                  <div className="story-meta"><span className="category-pill">{product.category || 'Handmade'}</span><span className="price">${Number(product.price || 0).toFixed(2)}</span></div>
                  <h2>{product.title}</h2><p>{product.description}</p>
                  <div className="product-byline"><span className="avatar avatar-small">{initials(product.creator?.username)}</span><span>Made by <strong>{product.creator?.username || 'Community creator'}</strong></span>
                    {user && (product.creator?._id === user.id || product.creator?._id === user._id) && <div className="owner-actions"><button className="text-link" onClick={() => openCompose('product', product)}>Edit</button><button className="delete-link" onClick={() => deleteItem('products', product)}>Remove</button></div>}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {visibleProducts.length === 0 && <EmptyState icon="⌑" title="The shelves are ready" text="There are no listings here yet. Creator members can add their first handmade item." action={user?.role === 'creator' ? <button className="button button-dark" onClick={() => openCompose('product')}>List an item</button> : <button className="button button-outline" onClick={() => setAuthMode('register')}>Join as a creator</button>} />}
        </main>
      )}

      <footer className="footer">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView('discover') }}><span className="brand-mark">i<span>i</span></span><span className="brand-name">interest<span>inn</span></span></a>
        <span>Connect · Create · Grow</span>
        <span className="footer-status"><i /> {apiState === 'online' ? 'Community API connected' : 'Waiting for the community API'}</span>
      </footer>

      {notice && <div className="toast" role="status">{notice}</div>}

      {authMode && (
        <Modal onClose={() => setAuthMode(null)}>
          <div className="modal-heading"><span className="eyebrow">{authMode === 'register' ? 'FIND YOUR PEOPLE' : 'WELCOME BACK'}</span><h2>{authMode === 'register' ? 'Make yourself at home.' : 'Good to see you again.'}</h2><p>{authMode === 'register' ? 'A kind community for the things you love.' : 'Your creative corner is right where you left it.'}</p></div>
          <form className="form-stack" onSubmit={handleAuth}>
            {authMode === 'register' && <label>Your name<input name="username" minLength="3" maxLength="32" required placeholder="e.g. Jamie Makes" /></label>}
            <label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></label>
            <label>Password<input name="password" type="password" minLength="8" required autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" /></label>
            {authMode === 'register' && <label>I'm joining as<select name="role" defaultValue="member"><option value="member">A member — here to explore</option><option value="creator">A creator — here to share my work</option></select></label>}
            <button className="button button-dark button-wide" type="submit">{authMode === 'register' ? 'Create my account' : 'Sign in'} <span>↗</span></button>
          </form>
          {googleEnabled && <>
            <div className="auth-divider"><span>or</span></div>
            <a className="button button-outline button-wide google-button" href={api.googleSignInUrl}>Continue with Google <span>G</span></a>
          </>}
          <p className="modal-switch">{authMode === 'register' ? 'Already part of the community?' : 'New around here?'} <button onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}>{authMode === 'register' ? 'Sign in' : 'Create an account'}</button></p>
          {authChecking && <p className="muted-copy">Checking your sign-in...</p>}
        </Modal>
      )}

      {compose && (
        <Modal onClose={() => setCompose(null)}>
          <div className="modal-heading"><span className="eyebrow">{compose.item ? 'MAKE IT YOURS' : 'ADD TO YOUR CORNER'}</span><h2>{compose.item ? 'A little update.' : composeTitle(compose.type)}</h2><p>{compose.type === 'note' ? 'Only you can see your journal notes.' : compose.type === 'circle' ? 'Circles are public and open for anyone to join.' : compose.type === 'circle-post' ? `Share an update with ${selectedCircle?.name || 'your circle'}.` : 'Share something useful, kind or curious with the community.'}</p></div>
          <form className="form-stack" onSubmit={handleCompose}>
            {compose.type === 'circle-post' ? null : (
              <label>{compose.type === 'circle' ? 'Circle name' : 'Title'}<input name={compose.type === 'circle' ? 'name' : 'title'} required maxLength={compose.type === 'circle' ? 70 : 160} defaultValue={compose.item?.title} placeholder={compose.type === 'circle' ? 'e.g. Sketchbook Sundays' : compose.type === 'story' ? 'What have you been making?' : 'Give it a thoughtful title'} /></label>
            )}
            <label>{compose.type === 'note' ? 'Your note' : compose.type === 'product' ? 'Description' : compose.type === 'circle' ? 'What brings this circle together?' : compose.type === 'circle-post' ? 'Your update' : 'Tell us a little more'}<textarea name={compose.type === 'product' ? 'description' : compose.type === 'circle' ? 'description' : 'content'} rows="5" maxLength={compose.type === 'note' ? 10000 : compose.type === 'circle' ? 1000 : compose.type === 'circle-post' ? 3000 : 5000} required={compose.type !== 'note'} defaultValue={compose.item?.content || compose.item?.description} placeholder={compose.type === 'circle' ? 'Describe the interest, who it is for, and what members can share...' : 'Start wherever you are...'} /></label>
            {compose.type !== 'note' && compose.type !== 'circle-post' && <label>Category<select name="category" defaultValue={compose.item?.category || (compose.type === 'discussion' ? 'General' : compose.type === 'product' ? 'Handmade' : compose.type === 'circle' ? 'Creative practice' : categories[0])}>
              {(compose.type === 'discussion' ? ['General', 'Getting started', 'Troubleshooting', 'Feedback', 'Ideas'] : compose.type === 'product' ? ['Handmade', 'Patterns', 'Supplies', 'Art & design', 'Other'] : compose.type === 'circle' ? ['Creative practice', 'Crafts', 'Art & design', 'Food', 'Outdoors', 'Other'] : categories).map((category) => <option key={category}>{category}</option>)}
            </select></label>}
            {compose.type === 'note' && <label>Notebook<select name="category" defaultValue={compose.item?.category || 'Reflection'}>{['Reflection', 'Project idea', 'Learning notes', 'To try'].map((category) => <option key={category}>{category}</option>)}</select></label>}
            {compose.type === 'product' && <label>Price (USD)<input name="price" type="number" min="0" step="0.01" required defaultValue={compose.item?.price} placeholder="0.00" /></label>}
            {(compose.type === 'story' || compose.type === 'product') && <label>Image (optional)<input name="image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" /><small className="field-hint">Image uploads require Cloudinary to be configured on the backend.</small></label>}
            <button className="button button-dark button-wide" type="submit">{compose.item ? 'Save changes' : compose.type === 'note' ? 'Save private note' : compose.type === 'circle' ? 'Create this circle' : compose.type === 'circle-post' ? 'Share with the circle' : 'Share with the community'} <span>↗</span></button>
          </form>
        </Modal>
      )}
    </div>
  )
}

function composeTitle(type) {
  if (type === 'story') return 'Share a little progress.'
  if (type === 'discussion') return 'Start a good conversation.'
  if (type === 'note') return 'Catch that thought.'
  if (type === 'circle') return 'Start a little circle.'
  if (type === 'circle-post') return 'Share with your circle.'
  return 'List something you made.'
}

function EmptyState({ icon, title, text, action }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h2>{title}</h2><p>{text}</p>{action}</div>
}

function DiscussionThread({ comment, comments, onReply, depth = 0 }) {
  const children = comments.filter((item) => String(item.parentId) === String(comment._id))
  return (
    <div className={`thread-comment thread-depth-${Math.min(depth, 3)}`}>
      <div className="reply-row">
        <span className="avatar avatar-small">{initials(comment.author?.username)}</span>
        <p><strong>{comment.author?.username || 'Maker'}</strong><br />{comment.text}</p>
        <button className="thread-reply-button" onClick={() => onReply(comment)}>Reply</button>
      </div>
      {children.map((child) => (
        <DiscussionThread key={child._id} comment={child} comments={comments} onReply={onReply} depth={depth + 1} />
      ))}
    </div>
  )
}

function Modal({ children, onClose }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    document.body.classList.add('modal-open')
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.classList.remove('modal-open')
    }
  }, [onClose])

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal-panel" role="dialog" aria-modal="true">{children}<button className="modal-close" aria-label="Close dialog" onClick={onClose}>×</button></section></div>
}

export default App
