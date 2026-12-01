const { PLAN_TIER_RANK } = require('../config/plans')
const { getEffectiveSubscription } = require('../services/subscriptionService')

const formatPlanName = code => {
  if (code === 'STARTER') return 'Starter'
  if (code === 'INTERMEDIATE') return 'Intermediate'
  if (code === 'ADVANCED') return 'Advanced'
  return 'Active'
}

const attachEntitlement = async (req, res, next) => {
  if (!req.user?.id) return next()
  try {
    const subscription = await getEffectiveSubscription(req.user.id)
    req.subscription = subscription
    req.activePlanCode = subscription ? subscription.planCode : 'NONE'
    req.activeTierRank = PLAN_TIER_RANK[req.activePlanCode] || 0
    return next()
  } catch (error) {
    console.error('Entitlement check failed:', error)
    return res
      .status(503)
      .json({ message: 'Subscription verification is temporarily unavailable.' })
  }
}

const requirePlan = minimumPlanCode => {
  const requiredRank = PLAN_TIER_RANK[minimumPlanCode] || 1

  return async (req, res, next) => {
    if (!req.user?.id) {
      return res.status(401).json({ message: 'Authentication required.' })
    }

    try {
      const subscription = await getEffectiveSubscription(req.user.id)
      const currentPlan = subscription ? subscription.planCode : 'NONE'
      const currentRank = PLAN_TIER_RANK[currentPlan] || 0

      if (!subscription) {
        return res.status(403).json({
          code: 'SUBSCRIPTION_REQUIRED',
          requiredPlan: minimumPlanCode,
          currentPlan: 'NONE',
          message: `An active ${formatPlanName(minimumPlanCode)} subscription (or higher) is required to access this feature.`
        })
      }

      if (currentRank < requiredRank) {
        return res.status(403).json({
          code: 'PLAN_UPGRADE_REQUIRED',
          requiredPlan: minimumPlanCode,
          currentPlan,
          message: `Upgrade to the ${formatPlanName(minimumPlanCode)} plan to unlock this feature.`
        })
      }

      req.subscription = subscription
      req.activePlanCode = currentPlan
      req.activeTierRank = currentRank
      return next()
    } catch (error) {
      console.error('Plan entitlement enforcement failed:', error)
      return res.status(503).json({
        message: 'Subscription verification is temporarily unavailable.'
      })
    }
  }
}

module.exports = {
  attachEntitlement,
  requirePlan
}
