# BUILDER PLATFORM - ESTRATÉGIAS DE PRICING E LIMITES

## 7.1 TIERS DE PRICING

### Free Tier (Hobby)
```typescript
export const FREE_TIER: PricingTier = {
  name: 'Free',
  monthlyPrice: 0,
  limits: {
    // Projects
    maxProjects: 3,
    maxActiveProjects: 1,
    projectStorageMB: 100,
    
    // Agents & Generation
    maxTokensPerMonth: 100000, // ~$1-2 in LLM costs
    maxAgentRuns: 50,
    maxConcurrentAgents: 1,
    
    // Files & Code
    maxFilesPerProject: 50,
    maxFileSize: '1MB',
    maxLinesOfCode: 5000,
    
    // Features
    suggestionsEnabled: true,
    maxSuggestionsPerDay: 100,
    realtimeCollaboration: false,
    customDomains: false,
    
    // Export & Deploy
    canExportCode: true,
    deploymentIntegrations: ['vercel-hobby'],
    maxDeployments: 3,
    
    // Support
    supportLevel: 'community',
    prioritySupport: false,
  },
  features: [
    'Basic project creation',
    'Code generation',
    'Real-time suggestions (limited)',
    'Export source code',
    'Community support',
  ],
};
```

### Pro Tier (Individual Developer)
```typescript
export const PRO_TIER: PricingTier = {
  name: 'Pro',
  monthlyPrice: 29,
  limits: {
    // Projects
    maxProjects: 25,
    maxActiveProjects: 5,
    projectStorageMB: 1000, // 1GB
    
    // Agents & Generation
    maxTokensPerMonth: 1000000, // ~$10-20 in LLM costs
    maxAgentRuns: 500,
    maxConcurrentAgents: 3,
    
    // Files & Code
    maxFilesPerProject: 500,
    maxFileSize: '10MB',
    maxLinesOfCode: 50000,
    
    // Features
    suggestionsEnabled: true,
    maxSuggestionsPerDay: 1000,
    realtimeCollaboration: true,
    customDomains: true,
    
    // Advanced Features
    gitIntegration: true,
    cicdIntegration: true,
    customTemplates: true,
    advancedTesting: true,
    
    // Export & Deploy
    canExportCode: true,
    deploymentIntegrations: ['vercel', 'netlify', 'aws', 'gcp'],
    maxDeployments: 25,
    
    // Support
    supportLevel: 'email',
    prioritySupport: true,
  },
  features: [
    'Everything in Free',
    'Advanced code generation',
    'Unlimited real-time suggestions',
    'Git integration',
    'CI/CD pipelines',
    'Custom deployment targets',
    'Priority email support',
  ],
};
```

### Team Tier (Small Teams)
```typescript
export const TEAM_TIER: PricingTier = {
  name: 'Team',
  monthlyPrice: 99,
  maxUsers: 10,
  limits: {
    // Projects (shared across team)
    maxProjects: 100,
    maxActiveProjects: 20,
    projectStorageMB: 5000, // 5GB
    
    // Agents & Generation
    maxTokensPerMonth: 5000000, // ~$50-100 in LLM costs
    maxAgentRuns: 2500,
    maxConcurrentAgents: 10,
    
    // Files & Code
    maxFilesPerProject: 1000,
    maxFileSize: '50MB',
    maxLinesOfCode: 200000,
    
    // Team Features
    suggestionsEnabled: true,
    maxSuggestionsPerDay: 10000,
    realtimeCollaboration: true,
    customDomains: true,
    teamWorkspaces: true,
    roleBasedAccess: true,
    auditLogs: true,
    
    // Advanced Features
    gitIntegration: true,
    cicdIntegration: true,
    customTemplates: true,
    advancedTesting: true,
    performanceMonitoring: true,
    
    // Export & Deploy
    canExportCode: true,
    deploymentIntegrations: ['all'],
    maxDeployments: 100,
    
    // Support
    supportLevel: 'priority',
    prioritySupport: true,
    dedicatedSlack: true,
  },
  features: [
    'Everything in Pro',
    'Team collaboration',
    'Role-based access control',
    'Audit logs',
    'Performance monitoring',
    'Dedicated Slack channel',
    'SLA guarantees',
  ],
};
```

### Enterprise Tier (Large Organizations)
```typescript
export const ENTERPRISE_TIER: PricingTier = {
  name: 'Enterprise',
  monthlyPrice: 'custom', // Starting at $499
  maxUsers: 'unlimited',
  limits: {
    // Projects
    maxProjects: 'unlimited',
    maxActiveProjects: 'unlimited',
    projectStorageMB: 'unlimited',
    
    // Agents & Generation
    maxTokensPerMonth: 'unlimited', // Separate LLM billing
    maxAgentRuns: 'unlimited',
    maxConcurrentAgents: 50,
    
    // Files & Code
    maxFilesPerProject: 'unlimited',
    maxFileSize: '1GB',
    maxLinesOfCode: 'unlimited',
    
    // Enterprise Features
    suggestionsEnabled: true,
    maxSuggestionsPerDay: 'unlimited',
    realtimeCollaboration: true,
    customDomains: true,
    teamWorkspaces: true,
    roleBasedAccess: true,
    auditLogs: true,
    ssoIntegration: true,
    onPremiseDeployment: true,
    
    // Advanced Features
    gitIntegration: true,
    cicdIntegration: true,
    customTemplates: true,
    advancedTesting: true,
    performanceMonitoring: true,
    securityScanning: true,
    complianceReporting: true,
    
    // Export & Deploy
    canExportCode: true,
    deploymentIntegrations: ['all', 'on-premise'],
    maxDeployments: 'unlimited',
    
    // Support
    supportLevel: 'dedicated',
    prioritySupport: true,
    dedicatedSlack: true,
    phoneSupport: true,
    dedicatedSuccess: true,
  },
  features: [
    'Everything in Team',
    'SSO integration',
    'On-premise deployment',
    'Security scanning',
    'Compliance reporting',
    'Dedicated customer success',
    'Phone support',
    'Custom integrations',
  ],
};
```

## 7.2 QUOTA SERVICE IMPLEMENTATION

```typescript
@Injectable()
export class QuotaService {
  constructor(
    private readonly redisService: RedisService,
    private readonly companyRepository: CompanyRepository,
    private readonly usageRepository: BuilderUsageRepository,
  ) {}

  async checkProjectQuota(companyId: string): Promise<QuotaCheckResult> {
    const tier = await this.getCompanyTier(companyId);
    const currentUsage = await this.getCurrentProjectCount(companyId);
    
    return {
      allowed: currentUsage < tier.limits.maxProjects,
      current: currentUsage,
      limit: tier.limits.maxProjects,
      remaining: Math.max(0, tier.limits.maxProjects - currentUsage),
    };
  }

  async checkTokenQuota(companyId: string, tokensRequested: number): Promise<QuotaCheckResult> {
    const tier = await this.getCompanyTier(companyId);
    const currentUsage = await this.getMonthlyTokenUsage(companyId);
    
    const wouldExceed = (currentUsage + tokensRequested) > tier.limits.maxTokensPerMonth;
    
    return {
      allowed: !wouldExceed,
      current: currentUsage,
      limit: tier.limits.maxTokensPerMonth,
      remaining: Math.max(0, tier.limits.maxTokensPerMonth - currentUsage),
      requestedAmount: tokensRequested,
    };
  }

  async checkAgentQuota(projectId: string, agentType: BuilderAgentType): Promise<void> {
    const project = await this.getProject(projectId);
    const tier = await this.getCompanyTier(project.companyId);
    
    // Check concurrent agents
    const activeAgents = await this.getActiveAgentRuns(project.companyId);
    if (activeAgents >= tier.limits.maxConcurrentAgents) {
      throw new QuotaExceededException(
        'CONCURRENT_AGENTS_LIMIT',
        `Maximum ${tier.limits.maxConcurrentAgents} concurrent agents allowed`
      );
    }
    
    // Check monthly agent runs
    const monthlyRuns = await this.getMonthlyAgentRuns(project.companyId);
    if (monthlyRuns >= tier.limits.maxAgentRuns) {
      throw new QuotaExceededException(
        'MONTHLY_AGENTS_LIMIT',
        `Maximum ${tier.limits.maxAgentRuns} agent runs per month`
      );
    }
    
    // Check real-time suggestions quota
    if (agentType === BuilderAgentType.SUGGEST) {
      const dailySuggestions = await this.getDailySuggestionCount(project.companyId);
      if (dailySuggestions >= tier.limits.maxSuggestionsPerDay) {
        throw new QuotaExceededException(
          'DAILY_SUGGESTIONS_LIMIT',
          `Maximum ${tier.limits.maxSuggestionsPerDay} suggestions per day`
        );
      }
    }
  }

  async incrementUsage(companyId: string, usage: {
    tokensUsed?: number;
    agentRun?: boolean;
    suggestion?: boolean;
    deployment?: boolean;
  }): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const month = new Date().toISOString().substring(0, 7);
    
    if (usage.tokensUsed) {
      await this.redisService.redis.incrby(
        `usage:${companyId}:tokens:${month}`,
        usage.tokensUsed
      );
      await this.redisService.redis.expire(
        `usage:${companyId}:tokens:${month}`,
        60 * 60 * 24 * 32 // 32 days
      );
    }
    
    if (usage.agentRun) {
      await this.redisService.redis.incr(`usage:${companyId}:agents:${month}`);
      await this.redisService.redis.expire(
        `usage:${companyId}:agents:${month}`,
        60 * 60 * 24 * 32
      );
    }
    
    if (usage.suggestion) {
      await this.redisService.redis.incr(`usage:${companyId}:suggestions:${today}`);
      await this.redisService.redis.expire(
        `usage:${companyId}:suggestions:${today}`,
        60 * 60 * 24 * 2 // 2 days
      );
    }
    
    // Store detailed usage in database for billing
    await this.usageRepository.create({
      companyId,
      date: new Date(),
      tokensUsed: usage.tokensUsed || 0,
      agentRuns: usage.agentRun ? 1 : 0,
      suggestions: usage.suggestion ? 1 : 0,
      deployments: usage.deployment ? 1 : 0,
    });
  }

  async getUsageAnalytics(companyId: string, period: 'day' | 'week' | 'month'): Promise<UsageAnalytics> {
    const endDate = new Date();
    const startDate = new Date();
    
    switch (period) {
      case 'day':
        startDate.setDate(endDate.getDate() - 1);
        break;
      case 'week':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(endDate.getMonth() - 1);
        break;
    }
    
    const usage = await this.usageRepository.getUsageByDateRange(
      companyId,
      startDate,
      endDate
    );
    
    return {
      period,
      totalTokens: usage.reduce((sum, u) => sum + u.tokensUsed, 0),
      totalAgentRuns: usage.reduce((sum, u) => sum + u.agentRuns, 0),
      totalSuggestions: usage.reduce((sum, u) => sum + u.suggestions, 0),
      totalDeployments: usage.reduce((sum, u) => sum + u.deployments, 0),
      dailyBreakdown: this.groupUsageByDay(usage),
      estimatedCost: this.calculateEstimatedCost(usage),
    };
  }

  private async getCompanyTier(companyId: string): Promise<PricingTier> {
    const company = await this.companyRepository.findById(companyId);
    
    switch (company?.builderTier) {
      case 'PRO':
        return PRO_TIER;
      case 'TEAM':
        return TEAM_TIER;
      case 'ENTERPRISE':
        return ENTERPRISE_TIER;
      default:
        return FREE_TIER;
    }
  }

  private calculateEstimatedCost(usage: BuilderUsage[]): number {
    const totalTokens = usage.reduce((sum, u) => sum + u.tokensUsed, 0);
    const totalAgentRuns = usage.reduce((sum, u) => sum + u.agentRuns, 0);
    
    // Rough cost calculation
    const tokenCost = (totalTokens / 1000) * 0.01; // $0.01 per 1K tokens
    const agentCost = totalAgentRuns * 0.05; // $0.05 per agent run
    
    return tokenCost + agentCost;
  }
}
```

## 7.3 RATE LIMITING IMPLEMENTATION

```typescript
@Injectable()
export class RateLimitService {
  constructor(private readonly redisService: RedisService) {}

  async checkRateLimit(
    identifier: string,
    action: 'api_request' | 'agent_dispatch' | 'suggestion' | 'file_operation',
    tier: PricingTier
  ): Promise<RateLimitResult> {
    const limits = this.getRateLimitsForTier(tier);
    const limit = limits[action];
    
    if (!limit) {
      return { allowed: true, remaining: Infinity, resetTime: 0 };
    }
    
    const key = `rate_limit:${identifier}:${action}`;
    const result = await this.redisService.incrementRateLimit(
      key,
      limit.window,
      limit.requests
    );
    
    return {
      allowed: result.remaining > 0,
      remaining: result.remaining,
      resetTime: result.resetTime,
      limit: limit.requests,
    };
  }

  private getRateLimitsForTier(tier: PricingTier): Record<string, RateLimit> {
    const baseRates = {
      api_request: { requests: 1000, window: 3600 }, // 1000/hour
      agent_dispatch: { requests: 100, window: 3600 }, // 100/hour
      suggestion: { requests: 500, window: 3600 }, // 500/hour
      file_operation: { requests: 200, window: 3600 }, // 200/hour
    };

    // Adjust based on tier
    switch (tier.name) {
      case 'Pro':
        return {
          ...baseRates,
          api_request: { requests: 5000, window: 3600 },
          agent_dispatch: { requests: 500, window: 3600 },
          suggestion: { requests: 2000, window: 3600 },
        };
      
      case 'Team':
        return {
          ...baseRates,
          api_request: { requests: 20000, window: 3600 },
          agent_dispatch: { requests: 2000, window: 3600 },
          suggestion: { requests: 10000, window: 3600 },
        };
      
      case 'Enterprise':
        return {
          api_request: { requests: 100000, window: 3600 },
          agent_dispatch: { requests: 10000, window: 3600 },
          suggestion: { requests: 50000, window: 3600 },
          file_operation: { requests: 10000, window: 3600 },
        };
      
      default: // Free tier
        return {
          ...baseRates,
          api_request: { requests: 500, window: 3600 },
          agent_dispatch: { requests: 20, window: 3600 },
          suggestion: { requests: 100, window: 3600 },
        };
    }
  }
}
```

## 7.4 BILLING INTEGRATION

```typescript
@Injectable()
export class BillingService {
  constructor(
    private readonly stripeService: StripeService,
    private readonly usageRepository: BuilderUsageRepository,
    private readonly quotaService: QuotaService,
  ) {}

  async calculateMonthlyBill(companyId: string, month: string): Promise<MonthlyBill> {
    const usage = await this.usageRepository.getMonthlyUsage(companyId, month);
    const tier = await this.quotaService.getCompanyTier(companyId);
    
    const baseCost = typeof tier.monthlyPrice === 'number' ? tier.monthlyPrice : 0;
    
    // Calculate overages
    const overageCosts = this.calculateOverages(usage, tier);
    
    return {
      companyId,
      month,
      tier: tier.name,
      baseCost,
      overageCosts,
      totalCost: baseCost + overageCosts.total,
      usage,
      breakdown: {
        subscription: baseCost,
        ...overageCosts.breakdown,
      },
    };
  }

  private calculateOverages(usage: MonthlyUsage, tier: PricingTier): {
    total: number;
    breakdown: Record<string, number>;
  } {
    const breakdown: Record<string, number> = {};
    let total = 0;

    // Token overages
    if (usage.totalTokens > tier.limits.maxTokensPerMonth) {
      const overageTokens = usage.totalTokens - tier.limits.maxTokensPerMonth;
      const cost = (overageTokens / 1000) * 0.015; // $0.015 per 1K tokens
      breakdown.tokens = cost;
      total += cost;
    }

    // Agent run overages
    if (usage.totalAgentRuns > tier.limits.maxAgentRuns) {
      const overageRuns = usage.totalAgentRuns - tier.limits.maxAgentRuns;
      const cost = overageRuns * 0.10; // $0.10 per additional run
      breakdown.agentRuns = cost;
      total += cost;
    }

    // Storage overages
    if (usage.totalStorageMB > tier.limits.projectStorageMB) {
      const overageGB = Math.ceil((usage.totalStorageMB - tier.limits.projectStorageMB) / 1024);
      const cost = overageGB * 2.00; // $2.00 per GB
      breakdown.storage = cost;
      total += cost;
    }

    return { total, breakdown };
  }

  async createUsageBasedInvoice(companyId: string): Promise<string> {
    const month = new Date().toISOString().substring(0, 7);
    const bill = await this.calculateMonthlyBill(companyId, month);
    
    if (bill.overageCosts.total === 0) {
      return null; // No usage charges
    }

    // Create Stripe invoice for overages
    const invoice = await this.stripeService.createInvoice({
      customer: await this.getStripeCustomerId(companyId),
      description: `Builder Platform usage for ${month}`,
      metadata: {
        companyId,
        month,
        type: 'usage',
      },
    });

    // Add line items for each overage
    for (const [type, amount] of Object.entries(bill.overageCosts.breakdown)) {
      await this.stripeService.addInvoiceItem({
        invoice: invoice.id,
        amount: Math.round(amount * 100), // Convert to cents
        currency: 'usd',
        description: `${type} overage for ${month}`,
      });
    }

    await this.stripeService.finalizeInvoice(invoice.id);
    
    return invoice.id;
  }
}
```

## 7.5 PRICING CONFIGURATION

```typescript
// pricing.config.ts
export const PRICING_CONFIG = {
  tiers: [FREE_TIER, PRO_TIER, TEAM_TIER, ENTERPRISE_TIER],
  
  overageRates: {
    tokens: 0.015, // per 1K tokens
    agentRuns: 0.10, // per run
    storage: 2.00, // per GB/month
    deployments: 1.00, // per deployment
  },
  
  rateLimit: {
    free: {
      requests: 100, // per hour
      agents: 5, // per hour
      suggestions: 50, // per hour
    },
    pro: {
      requests: 1000,
      agents: 50,
      suggestions: 500,
    },
    team: {
      requests: 5000,
      agents: 200,
      suggestions: 2000,
    },
    enterprise: {
      requests: 'unlimited',
      agents: 1000,
      suggestions: 10000,
    },
  },
  
  features: {
    realTimeSuggestions: ['pro', 'team', 'enterprise'],
    gitIntegration: ['pro', 'team', 'enterprise'],
    customDomains: ['pro', 'team', 'enterprise'],
    teamCollaboration: ['team', 'enterprise'],
    ssoIntegration: ['enterprise'],
    onPremise: ['enterprise'],
  },
  
  support: {
    free: 'community',
    pro: 'email',
    team: 'priority',
    enterprise: 'dedicated',
  },
};
```
