import './CommunityPage.css'
import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useWallet } from '../../hooks/useWallet'
import { useSpace } from '../../context/SpaceContext'
import { getApiUrl } from '../../Services/apiConfig'
import { getProfileReadAuthIfLocked } from '../../Services/profilePrivacyApi'
import { buildIdentityRouteState, resolveIdentity } from '../../utils/identityResolver'
import { Modal } from '../../components/overlay'
import { useToast } from '../../components/feedback'
import OfficialVideoSection from '../../components/community/OfficialVideoSection'
import { ParticipantGrowthChart } from '../../components/charts/InstitutionalCharts'
import AnimatedMetricValue from '../../components/metrics/AnimatedMetricValue'
import NftPoolSummary from '../../components/metrics/NftPoolSummary'
import PlatformFinancialValue from '../../components/metrics/PlatformFinancialValue'
import { fetchCommunitySummary } from '../../Services/communitySummary'
import { ethers } from 'ethers'
import {
  ArrowRight,
  BadgeInfo,
  BookOpen,
  Copy,
  Globe,
  HelpCircle,
  Megaphone,
  MessageCircle,
  Rocket,
  Route,
  Search,
  ShieldCheck,
  Trophy,
  Users,
  RefreshCw,
  Orbit,
  TrendingUp,
  DollarSign,
  Activity,
  ChevronRight,
  Network,
  Leaf,
} from 'lucide-react'
import { FaFacebookF, FaInstagram, FaDiscord } from 'react-icons/fa'
import { FaXTwitter } from 'react-icons/fa6'
import { PiTelegramLogoFill } from 'react-icons/pi'
import {
  FaChartLine,
  FaCoins,
  FaShieldAlt,
  FaStar,
  FaMedal,
  FaCrown,
  FaAward,
  FaWallet,
} from 'react-icons/fa'
import { MdEmojiEvents } from 'react-icons/md'
import { GiLaurelCrown, GiTrophyCup } from 'react-icons/gi'

const HERO_SLIDES = [
  {
    id: 1,
    images: {
      dark: '/images/community/community-hero-1-dark.png',
      light: '/images/community/community-hero-1-light.png',
      mobileDark: '/images/community/community-hero-1-mobile-dark.png',
      mobileLight: '/images/community/community-hero-1-mobile-light.png',
    },
    titleTop: 'FIN FREEDOM',
    titleMain: 'NETWORK COMMUNITY',
    tagline: 'Connect. Participate. Grow Together.',
    description:
      'A global community built on structure, participation, and shared progress.',
  },
  {
    id: 2,
    images: {
      dark: '/images/community/community-hero-2-dark.png',
      light: '/images/community/community-hero-2-light.png',
      mobileDark: '/images/community/community-hero-2-mobile-dark.png',
      mobileLight: '/images/community/community-hero-2-mobile-light.png',
    },
    titleTop: 'REAL PARTICIPATION',
    titleMain: 'REAL GROWTH',
    tagline: 'Engage. Contribute. Earn Together.',
    description:
      'Monitor real participation, track growth, and explore the live ecosystem.',
  },
]

const HERO_FEATURES = [
  { icon: Users, title: 'Global Community', text: 'Uniting people worldwide' },
  { icon: Network, title: 'Connect', text: 'Build meaningful relationships' },
  { icon: TrendingUp, title: 'Participate', text: 'Engage and contribute' },
  { icon: Leaf, title: 'Grow', text: 'Learn and achieve more' },
  { icon: Globe, title: 'Together', text: 'Stronger together' },
]

function HeroSlide({ slide, active }) {
  return (
    <div className={`community-hero__slide ${active ? 'is-active' : ''}`}>
      <picture className="community-hero__picture community-hero__picture--dark">
        <source media="(max-width: 640px)" srcSet={slide.images.mobileDark} />
        <img src={slide.images.dark} alt="" className="community-hero__image" />
      </picture>

      <picture className="community-hero__picture community-hero__picture--light">
        <source media="(max-width: 640px)" srcSet={slide.images.mobileLight} />
        <img src={slide.images.light} alt="" className="community-hero__image" />
      </picture>
    </div>
  )
}

async function fetchJson(path, options = {}) {
  if (path === '/api/community/summary') return fetchCommunitySummary()
  const url = /^https?:\/\//i.test(path) ? path : getApiUrl(path)
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(payload?.message || `Request failed: ${response.status}`)
  }

  return payload
}

const FALLBACK_SOCIAL_LINKS = [
  { id: 'telegram', key: 'telegram', label: 'Telegram', href: 'https://t.me/', icon: 'telegram' },
  { id: 'discord', key: 'discord', label: 'Discord', href: 'https://discord.gg/', icon: 'discord' },
  { id: 'x', key: 'x', label: 'X', href: 'https://x.com/', icon: 'x' },
]

const FALLBACK_COMMUNITY_RESOURCES = [
  { id: 'faq', key: 'faq', label: 'FAQ', route: 'support' },
  { id: 'tutorials', key: 'tutorials', label: 'Tutorials', route: 'support' },
  { id: 'support', key: 'support', label: 'Support', route: 'support' },
  { id: 'docs', key: 'docs', label: 'Documentation', route: 'support' },
]

const EMPTY_LEADERBOARD_STATE = { status: 'unavailable', items: [] }
const EMPTY_ANNOUNCEMENT_STATE = { status: 'unavailable', items: [] }

const LEADERBOARD_TABS = [
  { id: 'topEarners', label: 'Top Earners', icon: DollarSign },
  { id: 'topReferrers', label: 'Top Referrers', icon: Users },
  { id: 'mostActive', label: 'Most Active', icon: Activity },
]

const DOWNLINE_LEVEL_KEYS = Array.from({ length: 10 }, (_, index) => `level${index + 1}`)

const TOKEN_IMAGES = {
  fgt: '/images/fgt-token.png',
  fgtr: '/images/fgtr-token.png',
}

const ECOSYSTEM_PROGRAMS = [
  {
    id: 'fFreedom',
    title: 'F-Freedom Program',
    status: 'Live',
    icon: Users,
    type: 'live',
  },
  {
    id: 'freedomPlus',
    title: 'Freedom-Plus Program',
    status: 'Coming Soon',
    icon: Rocket,
    type: 'soon',
  },
  {
    id: 'freedomNft',
    title: 'Freedom NFT Program',
    status: 'Coming Soon',
    icon: ShieldCheck,
    type: 'soon',
  },
  {
    id: 'finFreedomCoin',
    title: 'Fin Freedom Coin',
    status: 'Coming Soon',
    icon: FaCoins,
    type: 'soon',
  },
  {
    id: 'marketplace',
    title: 'FFN Marketplace',
    status: 'Coming Soon',
    icon: Globe,
    type: 'soon',
  },
  {
    id: 'institute',
    title: 'Fin Freedom Institute',
    status: 'Coming Soon',
    icon: BookOpen,
    type: 'soon',
  },
]

// Medal components for top 3 ranks - static colors preserved
const RankMedal = ({ rank }) => {
  if (rank === 1) return <FaCrown size={16} style={{ color: '#FFD700', filter: 'drop-shadow(0 2px 4px rgba(255,215,0,0.3))' }} />
  if (rank === 2) return <FaMedal size={16} style={{ color: '#C0C0C0', filter: 'drop-shadow(0 2px 4px rgba(192,192,192,0.3))' }} />
  if (rank === 3) return <FaAward size={16} style={{ color: '#CD7F32', filter: 'drop-shadow(0 2px 4px rgba(205,127,50,0.3))' }} />
  return <span className="rank-number">#{rank}</span>
}

function resolveSocialIcon(icon) {
  if (icon === 'telegram') return PiTelegramLogoFill
  if (icon === 'instagram') return FaInstagram
  if (icon === 'facebook') return FaFacebookF
  if (icon === 'discord') return FaDiscord
  return FaXTwitter
}

function resolveResourceIcon(key) {
  if (key === 'faq') return HelpCircle
  if (key === 'tutorials') return BookOpen
  if (key === 'support') return MessageCircle
  return BadgeInfo
}

function CommunitySection({ eyebrow, title, text, children, className = '' }) {
  return (
    <div className={`community-section-block ${className}`}>
      <header className="community-section-title">
        {eyebrow ? <span>{eyebrow}</span> : null}
        <h2>{title}</h2>
        {text ? <p>{text}</p> : null}
      </header>

      {children}
    </div>
  )
}

const CommunityPage = ({ onNavigate }) => {
  const { t } = useTranslation()
  const communityT = useCallback((key, fallback, options) => t(`communityPage.${key}`, fallback, options), [t])
  const navigate = useNavigate()

  const pageToPathMap = {
    home: '/home',
    about: '/about',
    dashboard: '/dashboard',
    fFreedomProgram: '/f-freedom-program',
    activation: '/activation',
    orbits: '/orbits',
    community: '/community',
    support: '/support',
    account: '/account',
    preferences: '/preferences',
    security: '/security',
    activity: '/activity',
    admin: '/admin',
  }

  const { isConnected, account, connect } = useWallet()
  const { viewedAddress, isOwnSpace, switchToSelf, switchToVisitor } = useSpace()
  const toast = useToast()

  const resolvedAddress = viewedAddress || account || ''

  const [activeSlide, setActiveSlide] = useState(0)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [isJoinPromptOpen, setIsJoinPromptOpen] = useState(false)
  const [hasDismissedJoinPrompt, setHasDismissedJoinPrompt] = useState(false)
  const [isCheckingRegistration, setIsCheckingRegistration] = useState(true)
  const [userReferralCount, setUserReferralCount] = useState(0)
  const [userCommission, setUserCommission] = useState('0.00')
  const [downlineStats, setDownlineStats] = useState({
    level1: 0, level2: 0, level3: 0, level4: 0, level5: 0,
    level6: 0, level7: 0, level8: 0, level9: 0, level10: 0,
  })
  const [downlineEarnings, setDownlineEarnings] = useState({})
  const [currentCycle, setCurrentCycle] = useState(1)
  const [referralLink, setReferralLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [copiedAddress, setCopiedAddress] = useState('')
  const [lastUpdated, setLastUpdated] = useState(new Date().toLocaleTimeString())
  const [activeLeaderboardTab, setActiveLeaderboardTab] = useState('topEarners')
  const [isLeaderboardModalOpen, setIsLeaderboardModalOpen] = useState(false)
  const [profileInput, setProfileInput] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)
  const profileLookupAbortRef = useRef(null)
  const [profileLocked, setProfileLocked] = useState(false)
  const [profileLockedMessage, setProfileLockedMessage] = useState('')
  

  const [publicReadStats, setPublicReadStats] = useState({
    totalParticipants: 0,
    visibleCoreBalance: '0.00',
    readLayerStatus: 'Waiting for sync',
  })

  const [memberSummary, setMemberSummary] = useState({
    isRegistered: false,
    referrer: '',
    highestActiveLevel: 0,
    activeLevelsCount: 0,
    totalReceiptEarnings: '0.00',
    fgtTotal: '0.00',
    fgtrTotal: '0.00',
  })

  const [communityFeedStatus, setCommunityFeedStatus] = useState({
    leaderboard: 'unavailable',
    announcements: 'unavailable',
    growth: 'unavailable',
    events: 'unavailable',
    socialLinks: 'unavailable',
    resources: 'unavailable',
  })

  const [leaderboardState, setLeaderboardState] = useState(EMPTY_LEADERBOARD_STATE)
  const [announcementState, setAnnouncementState] = useState(EMPTY_ANNOUNCEMENT_STATE)
  const [eventState, setEventState] = useState({ status: 'unavailable', items: [] })
  const [socialLinkState, setSocialLinkState] = useState({ status: 'unavailable', items: [] })
  const [resourceState, setResourceState] = useState({ status: 'unavailable', items: [] })
  const [communityGrowth, setCommunityGrowth] = useState({ rangeDays: 30, series: [] })
  const [communityGlobalStats, setCommunityGlobalStats] = useState({
    totalUsers: 0,
    totalReceipts: 0,

    totalGeneratedVolume: '0.00',
    totalWalletCreditedPayouts: '0.00',
    totalEscrowLockedLifetime: '0.00',
    totalAutoUpgradeUsed: '0.00',
    totalEscrowReleasedToUsers: '0.00',
    currentEscrowLocked: '0.00',

    nftPoolReceived: '0.00',
    operationsReceived: '0.00',
    totalProtocolDistributedValue: '0.00',
    generatedGross: '0.00',
    walletCreditedLiquid: '0.00',
    escrowLockedLifetime: '0.00',
    autoUpgradeUsed: '0.00',
    escrowReleasedToUser: '0.00',
    nftPoolAllocated: '0.00',
    operationsAllocated: '0.00',
    nftPoolLiveBalance: '0.00',
    operationsLiveBalance: '0.00',

    // Backward-compatible aliases.
    totalGross: '0.00',
    totalLiquid: '0.00',
    totalEscrow: '0.00',
  })

  const [topReferrersData, setTopReferrersData] = useState([])
  const [mostActiveData, setMostActiveData] = useState([])
  const [isLoadingTabData, setIsLoadingTabData] = useState(false)
  const [orbitNetwork, setOrbitNetwork] = useState({})
  const [opsBalance, setOpsBalance] = useState('0.00')
  const [escrowBalance, setEscrowBalance] = useState('0.00')

  const formatToken = useCallback((value) => {
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return '0.00'
    return numeric.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }, [])

  const formatWhole = useCallback((value) => {
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return '0'
    return numeric.toLocaleString()
  }, [])

  const shortAddress = useCallback((addr) => {
    if (!addr || addr === ethers.ZeroAddress) return '—'
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }, [])

  const buildGlobalMetricState = useCallback((publicData = {}, statsData = {}) => {
    const totalGeneratedVolume =
      publicData.generatedGross ??
      statsData.generatedGross ??
      publicData.totalGeneratedVolume ??
      publicData.totalGross ??
      statsData.totalGross ??
      '0.00'

    const totalWalletCreditedPayouts =
      publicData.walletCreditedLiquid ??
      statsData.walletCreditedLiquid ??
      publicData.totalWalletCreditedPayouts ??
      publicData.totalLiquid ??
      statsData.totalLiquid ??
      '0.00'

    const totalEscrowLockedLifetime =
      publicData.escrowLockedLifetime ??
      statsData.escrowLockedLifetime ??
      publicData.totalEscrowLockedLifetime ??
      publicData.totalEscrow ??
      statsData.totalEscrow ??
      '0.00'

    const totalAutoUpgradeUsed =
      publicData.autoUpgradeUsed ??
      statsData.autoUpgradeUsed ??
      publicData.totalAutoUpgradeUsed ??
      statsData.totalAutoUpgradeUsed ??
      '0.00'

    const totalEscrowReleasedToUsers =
      publicData.escrowReleasedToUser ??
      statsData.escrowReleasedToUser ??
      publicData.totalEscrowReleasedToUsers ??
      statsData.totalEscrowReleasedToUsers ??
      '0.00'

    const nftPoolAllocated =
      publicData.nftPoolAllocated ??
      statsData.nftPoolAllocated ??
      publicData.nftPoolReceived ??
      statsData.nftPoolReceived ??
      '0.00'

    const operationsAllocated =
      publicData.operationsAllocated ??
      statsData.operationsAllocated ??
      publicData.operationsReceived ??
      statsData.operationsReceived ??
      '0.00'

    const nftPoolLiveBalance =
      publicData.nftPoolLiveBalance ??
      statsData.nftPoolLiveBalance ??
      publicData.nftPool ??
      publicData.nftPoolBalance ??
      publicData.nftPoolBalanceUsdt ??
      '0.00'

    const operationsLiveBalance =
      publicData.operationsLiveBalance ??
      statsData.operationsLiveBalance ??
      publicData.operations ??
      publicData.operationsBalance ??
      publicData.operationsBalanceUsdt ??
      publicData.opsBalance ??
      '0.00'

    return {
      totalUsers:
        Number(publicData.totalParticipants || statsData.totalUsers || 0),

      totalReceipts:
        Number(statsData.totalReceipts || 0),

      totalGeneratedVolume,
      totalWalletCreditedPayouts,
      totalEscrowLockedLifetime,
      totalAutoUpgradeUsed,
      totalEscrowReleasedToUsers,
      generatedGross: totalGeneratedVolume,
      walletCreditedLiquid: totalWalletCreditedPayouts,
      escrowLockedLifetime: totalEscrowLockedLifetime,
      autoUpgradeUsed: totalAutoUpgradeUsed,
      escrowReleasedToUser: totalEscrowReleasedToUsers,

      currentEscrowLocked:
        publicData.currentEscrowLocked ??
        statsData.currentEscrowLocked ??
        '0.00',

      nftPoolReceived: nftPoolAllocated,
      operationsReceived: operationsAllocated,
      nftPoolAllocated,
      operationsAllocated,

      totalProtocolDistributedValue:
        publicData.totalProtocolDistributedValue ??
        statsData.totalProtocolDistributedValue ??
        publicData.visibleCoreBalanceUsdt ??
        '0.00',

      nftPool: nftPoolLiveBalance,
      operations: operationsLiveBalance,
      nftPoolLiveBalance,
      operationsLiveBalance,
    }
  }, [])

  const viewerLabel = useMemo(() => {
    if (!resolvedAddress) return communityT('viewer.noActiveSpace', 'No active space')
    return isOwnSpace ? communityT('viewer.ownSpace', 'Your connected space') : communityT('viewer.visitorSpace', 'Visitor space')
  }, [resolvedAddress, isOwnSpace, communityT])

  const viewerAddressLabel = useMemo(() => {
    if (!resolvedAddress) return '—'
    return shortAddress(resolvedAddress)
  }, [resolvedAddress, shortAddress])

  const leaderboardItems = leaderboardState.items || []
  const announcementItems = announcementState.items || []
  const eventItems = eventState.items || []
  const socialItems = socialLinkState.items?.length ? socialLinkState.items : FALLBACK_SOCIAL_LINKS
  const resourceItems = resourceState.items?.length ? resourceState.items : FALLBACK_COMMUNITY_RESOURCES

  const totalVisibleNetwork = useMemo(() => {
    return DOWNLINE_LEVEL_KEYS.reduce((sum, key) => sum + Number(downlineStats[key] || 0), 0)
  }, [downlineStats])

  const currentUserLower = (resolvedAddress || '').toLowerCase()

  const leaderboardDataByTab = useMemo(() => {
    if (activeLeaderboardTab === 'topReferrers') {
      if (topReferrersData.length > 0) {
        return topReferrersData
      }
      const base = Array.isArray(leaderboardItems) ? leaderboardItems : []
      return base.map((item, index) => ({
        ...item,
        rank: index + 1,
        totalReferrals: item.receiptCount || 0,
        commissionEarned: item.totalEarned || '0.00'
      }))
    }
    
    if (activeLeaderboardTab === 'mostActive') {
      if (mostActiveData.length > 0) {
        return mostActiveData
      }
      const base = Array.isArray(leaderboardItems) ? leaderboardItems : []
      return base.map((item, index) => ({
        ...item,
        rank: index + 1,
        receiptCount: item.receiptCount || 0,
        totalVolume: item.totalGross || '0.00'
      }))
    }
    
    const base = Array.isArray(leaderboardItems) ? leaderboardItems : []
    return base.map((item, index) => ({
      ...item,
      rank: index + 1
    }))
  }, [activeLeaderboardTab, leaderboardItems, topReferrersData, mostActiveData])

  const SYSTEM_WALLETS = useMemo(
    () => String(import.meta.env.VITE_SYSTEM_WALLETS || '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
    []
  )

  const isSystemWallet =
    resolvedAddress &&
    SYSTEM_WALLETS.includes(resolvedAddress.toLowerCase())

  const isRegisteredUser =
    Boolean(memberSummary?.isRegistered) || isSystemWallet

  const shouldShowPrivateMoneyMetrics =
    !isCheckingRegistration && isRegisteredUser && !profileLocked

  const shouldShowPublicOnlyMetrics =
    isCheckingRegistration || !isRegisteredUser || profileLocked

  const canShowJoinPrompt = !profileLocked && !isCheckingRegistration && !isRegisteredUser

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
    }, 6000)

    return () => clearInterval(interval)
  }, [])


  useEffect(() => {
    if (isCheckingRegistration) return

    if (!isRegisteredUser && !hasDismissedJoinPrompt) {
      setIsJoinPromptOpen(true)
    }

    if (isRegisteredUser) {
      setIsJoinPromptOpen(false)
      setHasDismissedJoinPrompt(false)
    }
  }, [isCheckingRegistration, isRegisteredUser, hasDismissedJoinPrompt])

  const handleRoute = useCallback((route, section) => {
    if (onNavigate) {
      onNavigate(route, section)
      return
    }

    const nextPath = pageToPathMap[route] || '/home'
    navigate(nextPath)

    if (section) {
      window.setTimeout(() => {
        document.getElementById(section)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 160)
    }
  }, [navigate, onNavigate])

  const copyText = useCallback(async (value, type = 'generic') => {
    try {
      await navigator.clipboard.writeText(value)
      if (type === 'referral') {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
      if (type === 'address' || type === 'identity') {
        setCopiedAddress(value)
        setTimeout(() => setCopiedAddress(''), 2000)
      }
      toast.success(communityT('clipboard.copied', 'Copied to clipboard.'), { dedupeKey: `community-copy-${type}` })
    } catch (err) {
      console.error('Copy failed:', err)
      toast.danger(communityT('clipboard.copyFailed', 'Copy failed.'), { dedupeKey: 'community-copy-failed' })
    }
  }, [communityT, toast])

  const handleViewProfile = useCallback(async () => {
    const nextValue = profileInput.trim()

    if (!nextValue) {
      const message = communityT('profile.errors.empty', 'Enter a wallet address or Referral ID to view a public profile.')
      setProfileError(message)
      toast.warning(message, { dedupeKey: 'community-profile-empty' })
      return
    }

    profileLookupAbortRef.current?.abort()
    const controller = new AbortController()
    profileLookupAbortRef.current = controller
    setProfileError('')
    setProfileLoading(true)

    try {
      const identity = await resolveIdentity(nextValue, { signal: controller.signal })
      if (controller.signal.aborted || profileLookupAbortRef.current !== controller) return
      if (!identity.ok || !identity.walletAddress) {
        const message = identity.message || communityT('profile.errors.invalid', 'Enter a valid wallet address or Referral ID.')
        setProfileError(message)
        toast.warning(message, { dedupeKey: 'community-profile-invalid' })
        return
      }

      setProfileError('')
      switchToVisitor(identity.walletAddress)
      setProfileInput('')
      setProfileModalOpen(false)
      navigate('/account', { state: buildIdentityRouteState(identity) })
    } catch (error) {
      if (controller.signal.aborted || profileLookupAbortRef.current !== controller || error?.name === 'AbortError') return
      const message = error?.message || communityT('profile.errors.invalid', 'Enter a valid wallet address, FFN ID, or referral link.')
      setProfileError(message)
      toast.danger(message, { dedupeKey: 'community-profile-resolve-failed' })
    } finally {
      if (profileLookupAbortRef.current === controller) setProfileLoading(false)
    }
  }, [profileInput, switchToVisitor, navigate, communityT, toast])

  const handleLeaderboardProfile = useCallback((walletAddress) => {
    if (!walletAddress) return

    setProfileError('')
    switchToVisitor?.(walletAddress)
    setIsLeaderboardModalOpen(false)
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
    })
  }, [switchToVisitor])

  const handleReturnToMyProfile = useCallback(() => {
    setProfileError('')
    setProfileInput('')
    switchToSelf?.()
    toast.info(communityT('profile.returnedToast', 'Viewing your account again.'), { dedupeKey: 'community-profile-returned' })
  }, [switchToSelf, communityT, toast])

  const handleOpenProfileModal = useCallback(() => {
    setProfileModalOpen(true)
  }, [])

  const handleCloseProfileModal = useCallback(() => {
    profileLookupAbortRef.current?.abort()
    setProfileLoading(false)
    setProfileModalOpen(false)
  }, [])

  useEffect(() => () => profileLookupAbortRef.current?.abort(), [])

  const handleCloseJoinPrompt = useCallback(() => {
    setIsJoinPromptOpen(false)
    setHasDismissedJoinPrompt(true)
  }, [])

  const fetchPublicReadStats = useCallback(async () => {
    try {
      const [summaryPayload, statsPayload] = await Promise.all([
        fetchJson('/api/community/summary'),
        fetchJson('/api/community/stats').catch(() => ({ data: {} })),
      ])

      const data = summaryPayload?.data || {}
      const publicData = data.public || {}
      const feeds = data.feeds || {}
      const statsData = statsPayload?.data || {}

      const totalParticipantsValue =
        Number(publicData.totalParticipants || 0) ||
        Number(statsData.totalUsers || 0) ||
        0

      const visibleCoreBalanceValue =
        publicData.visibleCoreBalanceUsdt ||
        statsData.totalLiquid ||
        '0.00'

      const readLayerStatusValue = publicData.readLayerStatus || 'Syncing'

      setPublicReadStats({
        totalParticipants: totalParticipantsValue,
        visibleCoreBalance: visibleCoreBalanceValue,
        readLayerStatus: readLayerStatusValue,
      })

      const globalMetrics = buildGlobalMetricState(publicData, statsData)

      setCommunityGlobalStats({
        ...globalMetrics,

        // Backward-compatible aliases for older JSX below.
        totalGross: globalMetrics.totalGeneratedVolume,
        totalLiquid: globalMetrics.totalWalletCreditedPayouts,
        totalEscrow: globalMetrics.totalEscrowLockedLifetime,
      })

      setEscrowBalance(globalMetrics.currentEscrowLocked)
      
      setOpsBalance(globalMetrics.operationsAllocated)

      setCommunityFeedStatus((prev) => ({
        ...prev,
        announcements: feeds.announcements || 'unavailable',
        events: feeds.events || 'unavailable',
        socialLinks: feeds.socialLinks || 'unavailable',
        resources: feeds.resources || 'unavailable',
        leaderboard: feeds.leaderboard || 'live',
        growth: feeds.growth || 'live',
      }))
    } catch (err) {
      console.error('Error fetching public read stats:', err)
    }
  }, [buildGlobalMetricState])

  const fetchMemberSummary = useCallback(async () => {
    if (!resolvedAddress) {
      setIsCheckingRegistration(false)
      return
    }

    setIsCheckingRegistration(true)

    try {
      const profileReadHeaders = await getProfileReadAuthIfLocked(resolvedAddress, account)
      const payload = await fetchJson(`/api/community/member/${resolvedAddress}/summary`, { headers: profileReadHeaders })
      if (payload?.locked) {
        const message = payload.message || communityT('profile.lockedMessage', 'This profile is locked. You cannot view this profile.')
        setProfileLocked(true)
        setProfileLockedMessage(message)
        setMemberSummary(null)
        setUserReferralCount(0)
        setUserCommission('0.00')
        setDownlineStats({})
        setOrbitNetwork({})
        return
      }

      setProfileLocked(false)
      setProfileLockedMessage('')
      const data = payload?.data || {}

      setMemberSummary({
        isRegistered: Boolean(data.isRegistered),
        referrer: data.referrer || '',
        highestActiveLevel: Number(data.highestActiveLevel || 0),
        activeLevelsCount: Number(data.activeLevelsCount || 0),
        totalReceiptEarnings:
          data.walletCreditedLiquid ||
          data.totalReceiptEarnings ||
          '0.00',
        fgtTotal: data.fgtTotal || '0.00',
        fgtrTotal: data.fgtrTotal || '0.00',
      })
    } catch (err) {
      console.error('Error fetching member summary:', err)
    } finally {
      setIsCheckingRegistration(false)
    }
  }, [resolvedAddress, account, isOwnSpace, communityT])

  const fetchUserReferralStats = useCallback(async () => {
    if (!resolvedAddress) return
    if (profileLocked) return
    try {
      if (!isOwnSpace) {
        setUserReferralCount(0)
        setUserCommission('0.00')
        return
      }
      const profileReadHeaders = await getProfileReadAuthIfLocked(resolvedAddress, account)
      const payload = await fetchJson(`/api/community/member/${resolvedAddress}/referrals`, { headers: profileReadHeaders })
      if (payload?.locked) return
      const data = payload?.data || {}
      setUserReferralCount(Number(data.totalReferrals || 0))
      setUserCommission(
        data.walletCreditedLiquid ||
        data.commissionEarnedLiquid ||
        '0.00'
      )
    } catch (err) {
      console.error('Error fetching referral stats:', err)
      setUserReferralCount(0)
      setUserCommission('0.00')
    }
  }, [resolvedAddress, account, isOwnSpace, profileLocked])

  const fetchUserDownline = useCallback(async () => {
    if (!resolvedAddress) return
    if (profileLocked) return
    try {
      const profileReadHeaders = await getProfileReadAuthIfLocked(resolvedAddress, account)
      const payload = await fetchJson(`/api/community/member/${resolvedAddress}/orbit-network`, { headers: profileReadHeaders })
      if (payload?.locked) return
      const data = payload?.data || {}
      const levels = data.levels || {}
      setOrbitNetwork(levels)

      setDownlineStats({
        level1: Number(levels.level1?.totalMembersAcrossCycles || 0),
        level2: Number(levels.level2?.totalMembersAcrossCycles || 0),
        level3: Number(levels.level3?.totalMembersAcrossCycles || 0),
        level4: Number(levels.level4?.totalMembersAcrossCycles || 0),
        level5: Number(levels.level5?.totalMembersAcrossCycles || 0),
        level6: Number(levels.level6?.totalMembersAcrossCycles || 0),
        level7: Number(levels.level7?.totalMembersAcrossCycles || 0),
        level8: Number(levels.level8?.totalMembersAcrossCycles || 0),
        level9: Number(levels.level9?.totalMembersAcrossCycles || 0),
        level10: Number(levels.level10?.totalMembersAcrossCycles || 0),
      })

      setDownlineEarnings({})
      setCurrentCycle(Number(levels.level1?.latestCycle || 1))
    } catch (err) {
      console.error('Error fetching downline:', err)
      setDownlineEarnings({})
    }
  }, [resolvedAddress, account, isOwnSpace, profileLocked])

  const fetchLeaderboard = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/leaderboard?limit=50')
      const items = Array.isArray(payload?.data) ? payload.data : []
      setLeaderboardState({
        status: items.length ? 'live' : 'unavailable',
        items,
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        leaderboard: items.length ? 'live' : 'unavailable',
      }))
    } catch (err) {
      console.error('Error fetching leaderboard:', err)
      setLeaderboardState({ status: 'error', items: [] })
    }
  }, [])

  const fetchAnnouncements = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/announcements')
      const data = payload?.data || {}
      setAnnouncementState({
        status: data.status || 'unavailable',
        items: Array.isArray(data.items) ? data.items : [],
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        announcements: data.status || 'unavailable',
      }))
    } catch (err) {
      console.error('Error fetching announcements:', err)
      setAnnouncementState({ status: 'error', items: [] })
    }
  }, [])

  const fetchCommunityEvents = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/events')
      const data = payload?.data || {}
      setEventState({
        status: data.status || 'unavailable',
        items: Array.isArray(data.items) ? data.items : [],
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        events: data.status || 'unavailable',
      }))
    } catch (err) {
      console.error('Error fetching community events:', err)
      setEventState({ status: 'error', items: [] })
    }
  }, [])

  const fetchCommunitySocialLinks = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/social-links')
      const data = payload?.data || {}
      setSocialLinkState({
        status: data.status || 'unavailable',
        items: Array.isArray(data.items) ? data.items : [],
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        socialLinks: data.status || 'unavailable',
      }))
    } catch (err) {
      console.error('Error fetching social links:', err)
      setSocialLinkState({ status: 'error', items: [] })
    }
  }, [])

  const fetchCommunityResources = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/resources')
      const data = payload?.data || {}
      setResourceState({
        status: data.status || 'unavailable',
        items: Array.isArray(data.items) ? data.items : [],
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        resources: data.status || 'unavailable',
      }))
    } catch (err) {
      console.error('Error fetching resources:', err)
      setResourceState({ status: 'error', items: [] })
    }
  }, [])

  const fetchCommunityGrowthStats = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/growth?days=30')
      const data = payload?.data || {}
      setCommunityGrowth({
        rangeDays: Number(data.rangeDays || 30),
        series: Array.isArray(data.series) ? data.series : [],
      })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        growth: 'live',
      }))
    } catch (err) {
      console.error('Error fetching community growth stats:', err)
      setCommunityGrowth({ rangeDays: 30, series: [] })
      setCommunityFeedStatus((prev) => ({
        ...prev,
        growth: 'unavailable',
      }))
    }
  }, [])

  const fetchTopReferrers = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/top-referrers?limit=50')
      const data = Array.isArray(payload?.data) ? payload.data : []
      setTopReferrersData(data)
      return data
    } catch (err) {
      console.error('Error fetching top referrers:', err)
      return []
    }
  }, [])

  const fetchMostActive = useCallback(async () => {
    try {
      const payload = await fetchJson('/api/community/most-active?limit=50&days=30')
      const data = Array.isArray(payload?.data) ? payload.data : []
      setMostActiveData(data)
      return data
    } catch (err) {
      console.error('Error fetching most active:', err)
      return []
    }
  }, [])

  const refreshAnnouncements = useCallback(() => {
    fetchAnnouncements()
    setLastUpdated(new Date().toLocaleTimeString())
  }, [fetchAnnouncements])

  const refreshEvents = useCallback(() => {
    fetchCommunityEvents()
    setLastUpdated(new Date().toLocaleTimeString())
  }, [fetchCommunityEvents])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (isOwnSpace && account) {
      setReferralLink(`${window.location.origin}/register?ref=${account}`)
      return
    }
    setReferralLink('')
  }, [account, isOwnSpace])

  useEffect(() => {
    fetchPublicReadStats()
    fetchLeaderboard()
    fetchAnnouncements()
    fetchCommunityEvents()
    fetchCommunityGrowthStats()
    fetchCommunitySocialLinks()
    fetchCommunityResources()

    if (resolvedAddress) {
      fetchMemberSummary()
      fetchUserDownline()
      fetchUserReferralStats()
    }
  }, [
    fetchPublicReadStats,
    fetchLeaderboard,
    fetchAnnouncements,
    fetchCommunityEvents,
    fetchCommunityGrowthStats,
    fetchCommunitySocialLinks,
    fetchCommunityResources,
    fetchMemberSummary,
    fetchUserDownline,
    fetchUserReferralStats,
    resolvedAddress,
  ])

  useEffect(() => {
    const interval = setInterval(() => {
      fetchPublicReadStats()
      fetchLeaderboard()
      fetchAnnouncements()
      fetchCommunityEvents()
      fetchCommunityGrowthStats()
      if (resolvedAddress) {
        fetchMemberSummary()
        fetchUserDownline()
        fetchUserReferralStats()
      }
      setLastUpdated(new Date().toLocaleTimeString())
    }, 30000)

    return () => clearInterval(interval)
  }, [
    fetchPublicReadStats,
    fetchLeaderboard,
    fetchAnnouncements,
    fetchCommunityEvents,
    fetchCommunityGrowthStats,
    fetchMemberSummary,
    fetchUserDownline,
    fetchUserReferralStats,
    resolvedAddress,
  ])

  useEffect(() => {
      }, [
    publicReadStats.totalParticipants,
    communityGlobalStats.totalGross,
    communityGlobalStats.totalLiquid,
    communityGlobalStats.totalEscrow,
    opsBalance,
    leaderboardDataByTab.length,
    communityGrowth.series.length,
  ])

  useEffect(() => {
    const loadTabData = async () => {
      setIsLoadingTabData(true)
      
      if (activeLeaderboardTab === 'topReferrers' && topReferrersData.length === 0) {
        await fetchTopReferrers()
      } else if (activeLeaderboardTab === 'mostActive' && mostActiveData.length === 0) {
        await fetchMostActive()
      }
      
      setIsLoadingTabData(false)
    }
    
    loadTabData()
  }, [activeLeaderboardTab, fetchTopReferrers, fetchMostActive, topReferrersData.length, mostActiveData.length])

  return (
    <section className="community-page community-page--refined">
      <section className="community-hero community-hero--poster">
        <div className="community-hero__slider" aria-hidden="true">
          {HERO_SLIDES.map((slide, index) => (
            <HeroSlide key={slide.id} slide={slide} active={index === activeSlide} />
          ))}
        </div>

        <div className="community-hero__poster-content">
          <div className="community-hero__brandline">
            {communityT('hero.brand.finFreedom', 'Fin Freedom')} <span>{communityT('hero.brand.network', 'Network')}</span>
          </div>

          <h1 className="community-hero__poster-title">
            <span>{communityT('hero.titleTop', 'FIN FREEDOM')}</span>
            <strong>{communityT('hero.titleMain', 'NETWORK')}</strong>
            <em>{communityT('hero.titleAccent', 'COMMUNITY')}</em>
          </h1>

          <p className="community-hero__poster-tagline">
            {communityT('hero.taglineStart', 'Connect.')} <span>{communityT('hero.taglineHighlight', 'Participate.')}</span> {communityT('hero.taglineEnd', 'Grow Together.')}
          </p>

          <p className="community-hero__poster-description">
            {communityT('hero.descriptionStart', 'A global community built on structure, participation, and')} <span>{communityT('hero.descriptionHighlight', 'shared progress.')}</span>
          </p>

          <div className="community-hero__poster-features">
            {HERO_FEATURES.map(({ icon: Icon, title, text }, index) => (
              <article
                key={`hero-feature-${index}`}
                className={`community-hero-feature community-hero-feature--${index + 1}`}
              >
                <div className="community-hero-feature__icon">
                  <Icon size={28} />
                </div>
                <div>
                  <strong>{communityT(`hero.features.${index}.title`, title)}</strong>
                  <span>{communityT(`hero.features.${index}.text`, text)}</span>
                </div>
              </article>
            ))}
          </div>

          <div className="community-hero__poster-strip">
            {communityT('hero.strip', 'One Community. One Vision. Limitless Freedom.')}
          </div>
        </div>
      </section>

      <OfficialVideoSection />

      <button
        type="button"
        className="community-lookup-tool"
        onClick={handleOpenProfileModal}
        aria-label={communityT('lookup.openAriaLabel', 'Search for any member of the community')}
      >
        <span className="community-lookup-tool__icon"><Search size={16} /></span>
        <span className="community-lookup-tool__label">{communityT('lookup.toolLabel', 'Look up tool')}</span>
      </button>

      <Modal
        open={profileModalOpen}
        onClose={handleCloseProfileModal}
        title={communityT('profile.switcherLabel', 'Profile switcher')}
        description={communityT('profile.note', 'Enter a wallet address or Referral ID to view a public community profile.')}
        className="community-profile-modal community-profile-modal--overlay"
      >
            <div className="community-profile-switcher glass-panel">
              <div className="community-profile-switcher__head">
                <div>
                  <span className="community-profile-switcher__label muted-text">
                    {communityT('profile.switcherLabel', 'Profile switcher')}
                  </span>
                  <p className="community-profile-switcher__note soft-text">
                    {communityT('profile.note', 'Enter a wallet address or Referral ID to view a public community profile.')}
                  </p>
                </div>
              </div>

              <form className="community-profile-switcher__row" onSubmit={(event) => { event.preventDefault(); handleViewProfile() }}>
                <div className="community-profile-switcher__input-wrap">
                  <Globe size={16} />
                  <input
                    type="text"
                    className="community-profile-switcher__input"
                    value={profileInput}
                    onChange={(event) => { setProfileInput(event.target.value); setProfileError('') }}
                    placeholder={communityT('profile.placeholder', 'Wallet address, FFN ID, or referral link')}
                    autoComplete="off"
                    disabled={profileLoading}
                  />
                </div>

                <button
                  type="submit"
                  className="community-profile-switcher__submit"
                  disabled={profileLoading}
                >
                  {profileLoading ? 'Searching...' : communityT('profile.actions.view', 'View Profile')}
                </button>
              </form>

              {profileError ? (
                <p className="community-profile-switcher__error">{profileError}</p>
              ) : null}
            </div>
      </Modal>

      <Modal
        open={canShowJoinPrompt && isJoinPromptOpen}
        onClose={handleCloseJoinPrompt}
        closeLabel={communityT('joinPrompt.closeAriaLabel', 'Close join prompt')}
        className="community-join-modal community-join-modal--overlay"
        showClose
      >
            <span className="community-join-modal__eyebrow">{communityT('joinPrompt.eyebrow', 'Community access')}</span>

            <h2>{communityT('joinPrompt.title', 'It seems you are not registered yet')}</h2>

            <p>
              {communityT('joinPrompt.text', 'To join the community experience, enter through the F-Freedom Program. You can activate your route now or learn more before continuing.')}
            </p>

            <div className="community-join-modal__actions">
              <button type="button" onClick={() => handleRoute('activation')}>
                {communityT('joinPrompt.actions.join', 'Join F-Freedom Program')}
                <ArrowRight size={16} />
              </button>

              <button type="button" onClick={() => handleRoute('fFreedomProgram')}>
                {communityT('joinPrompt.actions.learnMore', 'Learn More')}
              </button>
            </div>
      </Modal>

      {canShowJoinPrompt && hasDismissedJoinPrompt ? (
        <button
          type="button"
          className="community-join-info-fab"
          onClick={() => setIsJoinPromptOpen(true)}
          aria-label={communityT('joinPrompt.openInfoAriaLabel', 'Open community join information')}
        >
          <BadgeInfo size={22} />
        </button>
      ) : null}

      {profileLocked ? (
        <CommunitySection
          eyebrow={communityT('profile.lockedEyebrow', 'Private Profile')}
          title={communityT('profile.lockedTitle', 'Profile locked')}
          text={profileLockedMessage || communityT('profile.lockedMessage', 'This profile is locked. You cannot view this profile.')}
          className="community-member-dashboard-section"
        >
          <div className="community-panel-empty glass-panel">
            <ShieldCheck size={18} style={{ color: 'var(--glow-blue)' }} />
            <div>
              <strong className="community-panel-empty__title">
                {communityT('profile.lockedTitle', 'Profile locked')}
              </strong>
              <p className="community-panel-empty__text soft-text">
                {profileLockedMessage || communityT('profile.lockedMessage', 'This profile is locked. You cannot view this profile.')}
              </p>
              {!isOwnSpace && (
                <button type="button" onClick={handleReturnToMyProfile}>
                  {communityT('profile.actions.return', 'Return to my profile')}
                </button>
              )}
            </div>
          </div>
        </CommunitySection>
      ) : null}

      <CommunitySection
        eyebrow={communityT('sections.ecosystem.eyebrow', 'Ecosystem Snapshot')}
        title={communityT('sections.ecosystem.title', 'Live community signals')}
        text={communityT('sections.ecosystem.text', 'Live dashboard-aligned metrics from the F-Freedom contract layer.')}
        className="community-ecosystem-programs-section"
      >
        <div
          className={`community-metrics__grid ${
            shouldShowPublicOnlyMetrics ? 'community-metrics__grid--public-only' : ''
          }`}
        >
          <div className="community-metrics__card glass-panel community-metrics__card--participants">
            <div className="community-metrics__icon">
              <Users size={18} />
            </div>

            <span className="community-metrics__label muted-text">
              Fin Freedom Participant
            </span>

            <strong className="community-metrics__value gradient-text-teal">
              <AnimatedMetricValue
                value={publicReadStats.totalParticipants || communityGlobalStats.totalUsers}
                format="participant"
              />
            </strong>

            {shouldShowPublicOnlyMetrics && (
              <div className="community-metrics__join-cta">
                <p className="muted-text">
                  {communityT('metrics.joinCta.text', 'Join the community to unlock full ecosystem metrics and insights.')}
                </p>

                <button
                  type="button"
                  className="connect-wallet-btn"
                  onClick={() => handleRoute('activation')}
                >
                  {communityT('metrics.joinCta.action', 'Join Community')}
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>

          {shouldShowPrivateMoneyMetrics ? (
            <>
              <div className="community-metrics__card glass-panel">
                <div className="community-metrics__icon">
                  <FaCoins size={18} />
                </div>
                <span className="community-metrics__label muted-text">{communityT('metrics.totalGeneratedVolume', 'Total Generated Volume')}</span>
                <strong className="community-metrics__value gradient-text-blue">
                  <PlatformFinancialValue metric="totalGenerated" />
                </strong>
              </div>

              <div className="community-metrics__card glass-panel">
                <span className="community-metrics__icon">
                  <ShieldCheck size={18} />
                </span>
                <span className="community-metrics__label muted-text">{communityT('metrics.currentEscrowLocked', 'Current Escrow Locked')}</span>
                <strong className="community-metrics__value gradient-text-gold">
                  <AnimatedMetricValue value={communityGlobalStats.currentEscrowLocked} prefix="$" decimals={2} />
                </strong>
              </div>

              <div className="community-metrics__card glass-panel">
                <span className="community-metrics__icon">
                  <ShieldCheck size={18} />
                </span>
                <span className="community-metrics__label muted-text">{communityT('metrics.escrowLockedLifetime', 'Escrow Locked Lifetime')}</span>
                <strong className="community-metrics__value gradient-text-gold">
                  <AnimatedMetricValue value={communityGlobalStats.totalEscrowLockedLifetime} prefix="$" decimals={2} />
                </strong>
              </div>

              <div className="community-metrics__card glass-panel">
                <span className="community-metrics__icon">
                  <RefreshCw size={18} />
                </span>
                <span className="community-metrics__label muted-text">{communityT('metrics.autoUpgradeUsed', 'Auto-upgrade Used')}</span>
                <strong className="community-metrics__value gradient-text-blue">
                  <AnimatedMetricValue value={communityGlobalStats.totalAutoUpgradeUsed} prefix="$" decimals={2} />
                </strong>
              </div>

              <div className="community-metrics__card glass-panel">
                <div className="community-metrics__icon">
                  <FaShieldAlt size={18} />
                </div>
                <NftPoolSummary />
              </div>

              <div className="community-metrics__card glass-panel">
                <div className="community-metrics__icon">
                  <FaWallet size={18} />
                </div>
                <span className="community-metrics__label muted-text">{communityT('metrics.operationsBalance', 'Operations Total Accumulated')}</span>
                <strong className="community-metrics__value gradient-text-blue">
                  <PlatformFinancialValue metric="operationsAccumulated" />
                </strong>
              </div>
            </>
          ) : null}
        </div>
      </CommunitySection>

      <CommunitySection
        eyebrow={communityT('sections.publicDashboard.eyebrow', 'Public Dashboard')}
        title={communityT('sections.publicDashboard.title', 'Growth and community activity')}
        text={communityT('sections.publicDashboard.text', 'Track participation movement and active contributors.')}
        className="community-public-dashboard-wide"
      >
        <div className="community-dashboard-card community-dashboard-card--wide glass-panel">
          <section className="community-growth">
            {communityGrowth.series.length ? (
              <>
                <ParticipantGrowthChart
                  data={communityGrowth.series}
                  totalParticipants={publicReadStats.totalParticipants || communityGlobalStats.totalUsers}
                  defaultRange={14}
                  emptyLabel={communityT('growth.syncing', 'Growth data syncing')}
                  ariaLabel={communityT('growth.ariaLabel', 'Fin Freedom participant growth chart')}
                />

                <p className="chart-note">
                  {communityT('growth.note', 'Switch between cumulative participation and daily registrations.')}
                </p>
              </>
            ) : (
              <div className="community-growth__chart community-empty-state">
                <div className="community-empty-state__icon">
                  <FaChartLine size={24} style={{ color: 'var(--glow-teal)' }} />
                </div>
                <div className="community-empty-state__body">
                  <strong>{communityT('growth.emptyTitle', 'Growth history is initializing')}</strong>
                  <p className="chart-note">{communityT('growth.emptyText', 'This view will populate as fresh growth data is indexed.')}</p>
                </div>
              </div>
            )}
          </section>

          <section className="community-leaderboard">
            <div className="leaderboard-tabs">
              {LEADERBOARD_TABS.map((tab) => {
                const Icon = tab.icon
                return (
                  <button type="button"
                    key={tab.id}
                    className={`leaderboard-tab ${activeLeaderboardTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveLeaderboardTab(tab.id)}
                  >
                    <Icon size={14} />
                    <span>{communityT(`leaderboard.tabs.${tab.id}`, tab.label)}</span>
                  </button>
                )
              })}
            </div>

            {isLoadingTabData && (
              <div className="leaderboard-loading">
                <div className="spinner-small"></div>
                <span>{communityT('leaderboard.loading', 'Loading data...')}</span>
              </div>
            )}

            <div className="leaderboard-list">
              {leaderboardDataByTab.length ? (
                leaderboardDataByTab.slice(0, 10).map((entry, idx) => {
                  const isViewer = currentUserLower && currentUserLower === String(entry.address || '').toLowerCase()
                  const fullAddress = entry.address || ''
                  return (
                    <div
                      key={`${activeLeaderboardTab}-${entry.rank}-${fullAddress}`}
                      className={`leaderboard-item ${isViewer ? 'leaderboard-item--viewer' : ''}`}
                    >
                      <div className={`rank-badge rank-${entry.rank}`}>
                        <RankMedal rank={entry.rank} />
                      </div>
                      <div className="leaderboard-address-wrap">
                        <div className="leaderboard-address">{shortAddress(fullAddress)}</div>
                        <div className="leaderboard-address-hover">
                          <span className="leaderboard-address-full">{fullAddress}</span>
                          <button
                            type="button"
                            className="leaderboard-copy-btn"
                            onClick={() => copyText(fullAddress, 'address')}
                          >
                            {copiedAddress === fullAddress ? <ShieldCheck size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                      <div className="leaderboard-earnings">
                        {activeLeaderboardTab === 'topEarners' && `$${formatToken(entry.totalEarned || 0)}`}
                        {activeLeaderboardTab === 'topReferrers' && formatWhole(entry.totalReferrals || 0)}
                        {activeLeaderboardTab === 'mostActive' && formatWhole(entry.receiptCount || 0)}
                      </div>
                      <div className="leaderboard-referrals">
                        {activeLeaderboardTab === 'topEarners' && communityT('leaderboard.receiptsLabel', '{{count}} receipts', { count: entry.receiptCount || 0 })}
                        {activeLeaderboardTab === 'topReferrers' && communityT('leaderboard.earnedLabel', '${{amount}} earned', { amount: formatToken(entry.commissionEarned || 0) })}
                        {activeLeaderboardTab === 'mostActive' && communityT('leaderboard.volumeLabel', '${{amount}} volume', { amount: formatToken(entry.totalVolume || entry.totalEarned || 0) })}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="community-panel-empty glass-panel">
                  <GiTrophyCup size={18} style={{ color: '#FFD700' }} />
                  <div>
                    <strong className="community-panel-empty__title">{communityT('leaderboard.emptyTitle', 'Leaderboard loading')}</strong>
                    <p className="community-panel-empty__text soft-text">
                      {communityT('leaderboard.emptyText', 'The leaderboard will populate as indexed activity becomes available.')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {leaderboardDataByTab.length > 0 && (
              <div className="leaderboard-footer">
                <button type="button" className="view-all-btn" onClick={() => setIsLeaderboardModalOpen(true)}>
                  <span>{communityT('leaderboard.viewFullBoard', 'View Full Board ({{count}} total)', { count: leaderboardDataByTab.length })}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </section>
        </div>
      </CommunitySection>

      {canShowJoinPrompt ? (
        <section className="community-inline-join-card glass-panel">
          <BadgeInfo size={24} />
          <div>
            <h2>{communityT('inlineJoin.title', 'Join the community through F-Freedom')}</h2>
            <p>
              {communityT('inlineJoin.text', 'Public community signals are visible. Full referral, downline, token, events, and resource tools unlock after registration.')}
            </p>
          </div>

          <div className="community-inline-join-card__actions">
            <button type="button" onClick={() => handleRoute('activation')}>
              {communityT('inlineJoin.actions.join', 'Join Program')}
            </button>
            <button type="button" onClick={() => handleRoute('fFreedomProgram')}>
              {communityT('inlineJoin.actions.learnMore', 'Learn More')}
            </button>
          </div>
        </section>
      ) : (
        <>
          <CommunitySection
            eyebrow={communityT('sections.member.eyebrow', 'Member Dashboard')}
            title={communityT('sections.member.title', 'Your community space')}
            text={communityT('sections.member.text', 'Referral tools, downline visibility, and account-linked activity.')}
            className="community-member-dashboard-section"
          >
            <div className="community-final-dashboard-shell">
              <section className="community-final-card community-final-events">
                <div className="events-list">
                  {eventItems.length ? (
                    eventItems.map((eventItem, index) => (
                      <div key={eventItem._id || eventItem.id || `event-${index}`} className="community-highlights__item type-event">
                        <span className="community-highlights__icon">
                          <MdEmojiEvents size={18} style={{ color: '#f59e0b' }} />
                        </span>
                        <div>
                          <h3 className="community-highlights__title">{eventItem.title}</h3>
                          <p className="community-highlights__text soft-text">
                            {eventItem.content || communityT('events.fallbackContent', 'Upcoming community event')}
                          </p>
                          <span className="highlight-date">{eventItem.date}</span>
                          {eventItem.ctaUrl && (
                            <div style={{ marginTop: '10px' }}>
                              <a href={eventItem.ctaUrl} target="_blank" rel="noreferrer" className="view-all-btn" style={{ textDecoration: 'none' }}>
                                <span>{eventItem.ctaLabel || communityT('events.openEvent', 'Open event')}</span>
                                <ArrowRight size={14} />
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="community-empty-state">
                      <div className="community-empty-state__icon">
                        <MdEmojiEvents size={24} style={{ color: '#f59e0b' }} />
                      </div>
                      <div className="community-empty-state__body">
                        <strong>{communityT('events.emptyTitle', 'No scheduled events yet')}</strong>
                        <p className="soft-text">
                          {communityT('events.emptyText', 'Check back soon for AMAs, contests, and official community sessions.')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <section className="community-final-card community-final-resources">
                <div className="resources-grid">
                  {resourceItems.map((item) => {
                    const ResolvedIcon = resolveResourceIcon(item.key)
                    const isExternal = Boolean(item.href)
                    const label = item._id || item.id ? item.label : communityT(`resources.${item.key}`, item.label)
                    return isExternal ? (
                      <a key={item._id || item.id || item.key} href={item.href} className="resource-link" target="_blank" rel="noreferrer">
                        <span className="resource-icon">
                          <ResolvedIcon size={18} style={{ color: 'var(--glow-blue)' }} />
                        </span>
                        <span>{label}</span>
                      </a>
                    ) : (
                      <button
                        key={item._id || item.id || item.key}
                        type="button"
                        className="resource-link"
                        onClick={() => handleRoute(item.route || 'support')}
                      >
                        <span className="resource-icon">
                          <ResolvedIcon size={18} style={{ color: 'var(--glow-blue)' }} />
                        </span>
                        <span>{label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="social-links">
                  <h4>{communityT('social.followUs', 'Follow us')}</h4>
                  <div className="social-icons">
                    {socialItems.map((item) => {
                      const Icon = resolveSocialIcon(item.icon)
                      const label = item._id || item.id ? item.label : communityT(`social.${item.key}`, item.label)
                      return (
                        <a
                          key={item._id || item.id || item.key}
                          href={item.href}
                          className="social-icon"
                          target="_blank"
                          rel="noreferrer"
                          aria-label={label}
                        >
                          <Icon size={18} />
                        </a>
                      )
                    })}
                  </div>
                </div>
              </section>
            </div>
          </CommunitySection>

          <CommunitySection
            eyebrow={communityT('sections.updates.eyebrow', 'Community Updates')}
            title={communityT('sections.updates.title', 'Announcements, events, and resources')}
            text={communityT('sections.updates.text', 'Stay connected with live community information.')}
            className="community-updates-section"
          >
            <div className="community-final-dashboard-shell">
              <section className="community-final-card community-final-updates">
                <div className="community-highlights__list">
                  {announcementItems.length ? (
                    announcementItems.map((announcement, index) => (
                      <div key={announcement._id || announcement.id || `announcement-${index}`} className={`community-highlights__item type-${announcement.type || 'info'}`}>
                        <span className="community-highlights__icon">
                          <Megaphone size={18} style={{ color: 'var(--glow-blue)' }} />
                        </span>
                        <div>
                          <h3 className="community-highlights__title">{announcement.title}</h3>
                          <p className="community-highlights__text soft-text">{announcement.content}</p>
                          <span className="highlight-date">{announcement.date}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="community-panel-empty glass-panel">
                      <Megaphone size={18} style={{ color: 'var(--glow-blue)' }} />
                      <div>
                        <strong className="community-panel-empty__title">{communityT('announcements.emptyTitle', 'Announcements coming soon')}</strong>
                        <p className="community-panel-empty__text soft-text">
                          {communityT('announcements.emptyText', 'Stay tuned for important updates and community news.')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </CommunitySection>
        </>
      )}

      <Modal
        open={isLeaderboardModalOpen}
        onClose={() => setIsLeaderboardModalOpen(false)}
        title={communityT('leaderboard.modalTitle', 'Full Leaderboard')}
        description={communityT(`leaderboard.tabs.${activeLeaderboardTab}`, LEADERBOARD_TABS.find((item) => item.id === activeLeaderboardTab)?.label)}
        closeLabel={communityT('leaderboard.closeLabel', 'Close leaderboard')}
        className="leaderboard-modal"
      >
        <div className="leaderboard-modal__body">
          <div className="leaderboard-modal-grid leaderboard-modal-grid--header" aria-hidden="true">
            <span>{communityT('leaderboard.columns.rank', 'Rank')}</span>
            <span>{communityT('leaderboard.columns.referralId', 'FFN ID')}</span>
            <span>{communityT('leaderboard.columns.wallet', 'Wallet')}</span>
            <span>{communityT('leaderboard.columns.funds', 'Funds')}</span>
            <span>{communityT('leaderboard.columns.activity', 'Activity')}</span>
          </div>

          <div className="leaderboard-modal-rows" role="list">
            {leaderboardDataByTab.map((entry) => {
              const fullAddress = entry.address || ''
              const referralId = entry.referralId || entry.addressReferralId || entry.shortCode || ''
              const isViewer = currentUserLower && currentUserLower === String(fullAddress).toLowerCase()
              const funds = activeLeaderboardTab === 'topReferrers'
                ? entry.commissionEarned
                : activeLeaderboardTab === 'mostActive'
                  ? (entry.totalVolume || entry.totalEarned)
                  : entry.totalEarned
              const fundsLabel = activeLeaderboardTab === 'mostActive'
                ? communityT('leaderboard.columns.volume', 'Volume')
                : communityT('leaderboard.columns.funds', 'Funds')
              const activity = activeLeaderboardTab === 'topReferrers'
                ? formatWhole(entry.totalReferrals || 0)
                : formatWhole(entry.receiptCount || 0)
              const activityLabel = activeLeaderboardTab === 'topReferrers'
                ? communityT('leaderboard.columns.referrals', 'Referrals')
                : communityT('leaderboard.columns.receipts', 'Receipts')

              return (
                <div
                  key={`modal-${activeLeaderboardTab}-${entry.rank}-${fullAddress}`}
                  className={`leaderboard-modal-grid leaderboard-modal-row ${isViewer ? 'leaderboard-item--viewer' : ''}`}
                  role="listitem"
                >
                  <div className="leaderboard-modal-field leaderboard-modal-field--rank">
                    <span className="leaderboard-modal-field__label">{communityT('leaderboard.columns.rank', 'Rank')}</span>
                    <div className={`rank-badge rank-${entry.rank}`}>
                      <RankMedal rank={entry.rank} />
                    </div>
                  </div>

                  <div className="leaderboard-modal-field leaderboard-modal-field--id">
                    <span className="leaderboard-modal-field__label">{communityT('leaderboard.columns.referralId', 'FFN ID')}</span>
                    <div className="leaderboard-modal-value-row">
                      {referralId ? (
                        <button
                          type="button"
                          className="leaderboard-modal-profile-link"
                          onClick={() => handleLeaderboardProfile(fullAddress)}
                          title={communityT('leaderboard.openProfile', 'Open community profile')}
                        >
                          {referralId}
                        </button>
                      ) : (
                        <span className="leaderboard-modal-value--muted">{communityT('leaderboard.idUnavailable', 'ID unavailable')}</span>
                      )}
                      {referralId && (
                        <button
                          type="button"
                          className="leaderboard-copy-btn leaderboard-copy-btn--modal"
                          onClick={() => copyText(referralId, 'identity')}
                          aria-label={communityT('leaderboard.copyReferralId', 'Copy FFN ID')}
                          title={communityT('leaderboard.copyReferralId', 'Copy FFN ID')}
                        >
                          {copiedAddress === referralId ? <ShieldCheck size={14} /> : <Copy size={14} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="leaderboard-modal-field leaderboard-modal-field--wallet">
                    <span className="leaderboard-modal-field__label">{communityT('leaderboard.columns.wallet', 'Wallet')}</span>
                    <div className="leaderboard-modal-value-row">
                      <button
                        type="button"
                        className="leaderboard-modal-profile-link leaderboard-modal-profile-link--wallet"
                        onClick={() => handleLeaderboardProfile(fullAddress)}
                        title={communityT('leaderboard.openProfile', 'Open community profile')}
                      >
                        {fullAddress}
                      </button>
                      <button
                        type="button"
                        className="leaderboard-copy-btn leaderboard-copy-btn--modal"
                        onClick={() => copyText(fullAddress, 'address')}
                        aria-label={communityT('leaderboard.copyWallet', 'Copy wallet address')}
                        title={communityT('leaderboard.copyWallet', 'Copy wallet address')}
                      >
                        {copiedAddress === fullAddress ? <ShieldCheck size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  <div className="leaderboard-modal-field leaderboard-modal-field--funds">
                    <span className="leaderboard-modal-field__label">{fundsLabel}</span>
                    <strong className="leaderboard-modal-funds">${formatToken(funds || 0)}</strong>
                  </div>

                  <div className="leaderboard-modal-field leaderboard-modal-field--activity">
                    <span className="leaderboard-modal-field__label">{activityLabel}</span>
                    <span className="leaderboard-modal-activity">{activity}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Modal>
    </section>
  )
}

export default CommunityPage
