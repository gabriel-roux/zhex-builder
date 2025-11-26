# BUILDER PLATFORM - SEGURANÇA E COMPLIANCE

## 9.1 ARQUITETURA DE SEGURANÇA

### Security Layers Overview
```
┌─────────────────────────────────────────────────────────────┐
│                    SECURITY LAYERS                          │
├─────────────────────────────────────────────────────────────┤
│  Network Security (WAF, DDoS Protection, TLS 1.3)         │
├─────────────────────────────────────────────────────────────┤
│  API Security (Rate Limiting, Authentication, CORS)        │
├─────────────────────────────────────────────────────────────┤
│  Application Security (Input Validation, OWASP Top 10)     │
├─────────────────────────────────────────────────────────────┤
│  Code Isolation (Docker Sandbox, User Code Execution)      │
├─────────────────────────────────────────────────────────────┤
│  Data Security (Encryption at Rest/Transit, PII Handling)  │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure Security (Zero Trust, IAM, Audit Logs)     │
└─────────────────────────────────────────────────────────────┘
```

## 9.2 CODE ISOLATION & SANDBOXING

### Docker Security Sandbox
```typescript
@Injectable()
export class CodeExecutionService {
  constructor(
    private readonly dockerService: DockerService,
    private readonly securityValidator: SecurityValidator,
    private readonly auditLogger: AuditLogger,
  ) {}

  async executeUserCode(input: {
    projectId: string;
    userId: string;
    code: string;
    language: string;
    timeout?: number;
  }): Promise<ExecutionResult> {
    // 1. Security validation
    await this.validateCodeSecurity(input.code, input.language);
    
    // 2. Create isolated container
    const containerId = await this.createSecureContainer({
      projectId: input.projectId,
      userId: input.userId,
      language: input.language,
    });
    
    try {
      // 3. Execute with strict limits
      const result = await this.dockerService.executeInContainer({
        containerId,
        command: this.buildExecutionCommand(input.code, input.language),
        timeout: input.timeout || 30000, // 30s max
        memoryLimit: '256m',
        cpuLimit: '0.5',
        networkMode: 'none', // No network access
        readOnly: true,
        tempfs: { '/tmp': 'size=100m,noexec' },
      });
      
      // 4. Audit log
      await this.auditLogger.log({
        action: 'CODE_EXECUTION',
        userId: input.userId,
        projectId: input.projectId,
        metadata: {
          language: input.language,
          duration: result.duration,
          success: result.success,
        },
      });
      
      return result;
      
    } finally {
      // 5. Always cleanup container
      await this.dockerService.removeContainer(containerId);
    }
  }

  private async validateCodeSecurity(code: string, language: string): Promise<void> {
    const threats = await this.securityValidator.scanCode({
      code,
      language,
      rules: [
        'no-file-system-access',
        'no-network-calls',
        'no-process-execution',
        'no-environment-access',
        'no-eval-injection',
        'no-sensitive-apis',
      ],
    });
    
    if (threats.length > 0) {
      throw new SecurityException('MALICIOUS_CODE_DETECTED', {
        threats: threats.map(t => t.type),
        details: threats,
      });
    }
  }

  private async createSecureContainer(config: {
    projectId: string;
    userId: string;
    language: string;
  }): Promise<string> {
    const securityOpts = [
      '--security-opt=no-new-privileges:true',
      '--security-opt=seccomp=default.json',
      '--cap-drop=ALL',
      '--read-only',
      '--tmpfs=/tmp:noexec,nosuid,size=100m',
      '--user=nobody:nobody',
    ];

    return this.dockerService.createContainer({
      image: this.getSecureImage(config.language),
      securityOpt: securityOpts,
      networkMode: 'none',
      memory: '256m',
      cpus: '0.5',
      pidsLimit: 50,
      oomKillDisable: false,
      labels: {
        'builder.project.id': config.projectId,
        'builder.user.id': config.userId,
        'builder.type': 'code-execution',
      },
    });
  }

  private getSecureImage(language: string): string {
    const secureImages = {
      javascript: 'builder/node:18-alpine-secure',
      typescript: 'builder/node:18-alpine-secure', 
      python: 'builder/python:3.11-alpine-secure',
      // Custom images with security hardening
    };
    
    return secureImages[language] || 'builder/generic-secure';
  }
}
```

### Security Validator Implementation
```typescript
@Injectable()
export class SecurityValidator {
  async scanCode(input: {
    code: string;
    language: string;
    rules: string[];
  }): Promise<SecurityThreat[]> {
    const threats: SecurityThreat[] = [];
    
    // Static analysis patterns
    const dangerousPatterns = {
      'no-file-system-access': [
        /require\(['"]fs['"]\)/g,
        /import.*from ['"]fs['"]/g,
        /readFile|writeFile|unlink/g,
        /__dirname|__filename/g,
      ],
      'no-network-calls': [
        /fetch\(|axios\.|http\.|https\./g,
        /XMLHttpRequest|WebSocket/g,
        /require\(['"]http['"]\)/g,
      ],
      'no-process-execution': [
        /exec\(|spawn\(|child_process/g,
        /process\.exit|process\.kill/g,
        /require\(['"]child_process['"]\)/g,
      ],
      'no-eval-injection': [
        /eval\(|Function\(|setTimeout\(.*string/g,
        /document\.write|innerHTML\s*=/g,
        /dangerouslySetInnerHTML/g,
      ],
    };
    
    for (const rule of input.rules) {
      const patterns = dangerousPatterns[rule];
      if (!patterns) continue;
      
      for (const pattern of patterns) {
        const matches = input.code.match(pattern);
        if (matches) {
          threats.push({
            type: rule,
            severity: this.getSeverity(rule),
            description: this.getDescription(rule),
            matches: matches,
            line: this.getLineNumber(input.code, matches[0]),
          });
        }
      }
    }
    
    return threats;
  }

  async validateFileUpload(file: {
    name: string;
    content: Buffer;
    mimeType: string;
  }): Promise<void> {
    // File type validation
    const allowedTypes = [
      'text/plain',
      'application/json',
      'text/javascript',
      'text/typescript',
      'text/css',
      'text/html',
      'text/markdown',
    ];
    
    if (!allowedTypes.includes(file.mimeType)) {
      throw new SecurityException('INVALID_FILE_TYPE', {
        provided: file.mimeType,
        allowed: allowedTypes,
      });
    }
    
    // File size validation
    if (file.content.length > 10 * 1024 * 1024) { // 10MB
      throw new SecurityException('FILE_TOO_LARGE', {
        size: file.content.length,
        limit: 10 * 1024 * 1024,
      });
    }
    
    // Content scan for malware patterns
    await this.scanFileContent(file.content.toString());
  }

  private async scanFileContent(content: string): Promise<void> {
    const malwarePatterns = [
      /eval\s*\(\s*atob\s*\(/g, // Base64 encoded eval
      /<script.*?>.*?<\/script>/gis, // Embedded scripts
      /javascript:\s*void\s*\(0\)/g, // XSS patterns
      /on\w+\s*=\s*["'][^"']*["']/g, // Event handlers
    ];
    
    for (const pattern of malwarePatterns) {
      if (pattern.test(content)) {
        throw new SecurityException('MALICIOUS_CONTENT_DETECTED', {
          pattern: pattern.source,
        });
      }
    }
  }
}
```

## 9.3 AUTHENTICATION & AUTHORIZATION

### JWT + Session Management
```typescript
@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly userRepository: UserRepository,
    private readonly auditLogger: AuditLogger,
  ) {}

  async authenticate(input: {
    email: string;
    password: string;
    mfaCode?: string;
    userAgent: string;
    ipAddress: string;
  }): Promise<AuthResult> {
    // 1. Rate limiting
    await this.checkAuthRateLimit(input.email, input.ipAddress);
    
    // 2. Validate credentials
    const user = await this.validateCredentials(input.email, input.password);
    
    // 3. Check MFA if enabled
    if (user.mfaEnabled && !input.mfaCode) {
      return { requiresMfa: true, sessionId: null, tokens: null };
    }
    
    if (user.mfaEnabled) {
      await this.validateMfaCode(user.id, input.mfaCode);
    }
    
    // 4. Generate session
    const sessionId = await this.createSession({
      userId: user.id,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });
    
    // 5. Generate JWT tokens
    const tokens = await this.generateTokens(user, sessionId);
    
    // 6. Audit log
    await this.auditLogger.log({
      action: 'USER_LOGIN',
      userId: user.id,
      metadata: {
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        mfaUsed: user.mfaEnabled,
      },
    });
    
    return {
      requiresMfa: false,
      sessionId,
      tokens,
      user: this.sanitizeUser(user),
    };
  }

  async createSession(input: {
    userId: string;
    userAgent: string;
    ipAddress: string;
  }): Promise<string> {
    const sessionId = randomUUID();
    const session: UserSession = {
      id: sessionId,
      userId: input.userId,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      createdAt: new Date(),
      lastActivity: new Date(),
      isActive: true,
    };
    
    // Store in Redis with TTL
    await this.redisService.set(
      `session:${sessionId}`,
      session,
      24 * 60 * 60 // 24 hours
    );
    
    // Track user sessions
    await this.redisService.redis.sadd(`user:${input.userId}:sessions`, sessionId);
    
    return sessionId;
  }

  async validateSession(sessionId: string): Promise<UserSession | null> {
    const session = await this.redisService.get<UserSession>(`session:${sessionId}`);
    
    if (!session || !session.isActive) {
      return null;
    }
    
    // Update last activity
    session.lastActivity = new Date();
    await this.redisService.set(`session:${sessionId}`, session, 24 * 60 * 60);
    
    return session;
  }

  async revokeSession(sessionId: string, reason: string): Promise<void> {
    const session = await this.redisService.get<UserSession>(`session:${sessionId}`);
    
    if (session) {
      // Mark as revoked
      session.isActive = false;
      session.revokedAt = new Date();
      session.revokeReason = reason;
      
      await this.redisService.set(`session:${sessionId}`, session, 60 * 60); // Keep for 1 hour for audit
      
      // Remove from active sessions
      await this.redisService.redis.srem(`user:${session.userId}:sessions`, sessionId);
      
      // Audit log
      await this.auditLogger.log({
        action: 'SESSION_REVOKED',
        userId: session.userId,
        metadata: { sessionId, reason },
      });
    }
  }
}
```

### Role-Based Access Control (RBAC)
```typescript
@Injectable()
export class AuthorizationService {
  async checkPermission(input: {
    userId: string;
    resource: string;
    action: string;
    context?: Record<string, any>;
  }): Promise<boolean> {
    // 1. Get user roles and permissions
    const userRoles = await this.getUserRoles(input.userId);
    const permissions = await this.getRolePermissions(userRoles);
    
    // 2. Check direct permission
    const hasDirectPermission = permissions.some(p => 
      p.resource === input.resource && 
      p.action === input.action
    );
    
    if (hasDirectPermission) return true;
    
    // 3. Check contextual permissions (e.g., project owner)
    if (input.context) {
      return this.checkContextualPermission(input, userRoles);
    }
    
    return false;
  }

  private async checkContextualPermission(
    input: { userId: string; resource: string; action: string; context: Record<string, any> },
    userRoles: UserRole[]
  ): Promise<boolean> {
    // Project-specific permissions
    if (input.resource.startsWith('project.') && input.context.projectId) {
      const project = await this.getProject(input.context.projectId);
      
      // Project owner has all permissions
      if (project.userId === input.userId) return true;
      
      // Check team member permissions
      const teamMember = await this.getTeamMember(input.context.projectId, input.userId);
      if (teamMember) {
        return this.checkTeamPermission(teamMember.role, input.action);
      }
    }
    
    // Company-specific permissions
    if (input.context.companyId) {
      const companyRole = await this.getCompanyRole(input.userId, input.context.companyId);
      return this.checkCompanyPermission(companyRole, input.resource, input.action);
    }
    
    return false;
  }

  @UseGuards(AuthGuard, PermissionGuard)
  @RequirePermission('project.read')
  async getProject(@Param('id') id: string, @CurrentUser() user: User) {
    // Implementation
  }

  @UseGuards(AuthGuard, PermissionGuard)
  @RequirePermission('project.write')
  async updateProject(@Param('id') id: string, @CurrentUser() user: User) {
    // Implementation
  }
}
```

## 9.4 DATA PROTECTION & PRIVACY

### PII Handling & GDPR Compliance
```typescript
@Injectable()
export class DataProtectionService {
  async anonymizeUserData(userId: string): Promise<void> {
    // 1. Identify all user data
    const dataLocations = [
      { table: 'users', field: 'email', action: 'anonymize' },
      { table: 'users', field: 'name', action: 'anonymize' },
      { table: 'builder_projects', field: 'name', action: 'keep' }, // Business data
      { table: 'builder_conversations', field: 'content', action: 'anonymize' },
      { table: 'builder_logs', field: 'metadata', action: 'scrub' },
    ];
    
    // 2. Apply anonymization
    for (const location of dataLocations) {
      await this.applyAnonymization(userId, location);
    }
    
    // 3. Update user record
    await this.userRepository.update(userId, {
      email: `anonymized-${userId}@deleted.local`,
      name: 'Anonymized User',
      isAnonymized: true,
      anonymizedAt: new Date(),
    });
  }

  async handleDataSubjectRequest(request: {
    type: 'access' | 'portability' | 'erasure' | 'rectification';
    userId: string;
    details?: any;
  }): Promise<DataSubjectResponse> {
    switch (request.type) {
      case 'access':
        return this.generateDataReport(request.userId);
      
      case 'portability':
        return this.exportUserData(request.userId);
      
      case 'erasure':
        await this.deleteUserData(request.userId);
        return { success: true, message: 'Data deleted' };
      
      case 'rectification':
        await this.updateUserData(request.userId, request.details);
        return { success: true, message: 'Data updated' };
    }
  }

  private async generateDataReport(userId: string): Promise<DataReport> {
    return {
      personalData: await this.getUserPersonalData(userId),
      projects: await this.getUserProjects(userId),
      conversations: await this.getUserConversations(userId),
      usage: await this.getUserUsageData(userId),
      retentionInfo: this.getRetentionInfo(),
    };
  }
}
```

### Encryption Service
```typescript
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyDerivation = 'pbkdf2';
  
  constructor(private readonly configService: ConfigService) {}

  async encryptSensitiveData(data: string): Promise<EncryptedData> {
    const key = await this.deriveKey();
    const iv = randomBytes(16);
    const cipher = createCipher(this.algorithm, key);
    cipher.setAAD(Buffer.from('builder-platform'));
    
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      algorithm: this.algorithm,
    };
  }

  async decryptSensitiveData(encryptedData: EncryptedData): Promise<string> {
    const key = await this.deriveKey();
    const decipher = createDecipher(this.algorithm, key);
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    decipher.setAAD(Buffer.from('builder-platform'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  private async deriveKey(): Promise<Buffer> {
    const masterKey = this.configService.get('ENCRYPTION_MASTER_KEY');
    const salt = Buffer.from(this.configService.get('ENCRYPTION_SALT'), 'hex');
    
    return new Promise((resolve, reject) => {
      pbkdf2(masterKey, salt, 100000, 32, 'sha256', (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      });
    });
  }
}
```

## 9.5 AUDIT LOGGING & MONITORING

### Comprehensive Audit System
```typescript
@Injectable()
export class AuditLogger {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  async log(entry: {
    action: string;
    userId?: string;
    projectId?: string;
    resource?: string;
    level?: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
    metadata?: Record<string, any>;
  }): Promise<void> {
    const auditEntry: AuditLog = {
      id: randomUUID(),
      timestamp: new Date(),
      action: entry.action,
      userId: entry.userId,
      projectId: entry.projectId,
      resource: entry.resource,
      level: entry.level || 'INFO',
      metadata: this.sanitizeMetadata(entry.metadata),
      ipAddress: this.getCurrentIPAddress(),
      userAgent: this.getCurrentUserAgent(),
    };

    // 1. Store in database
    await this.prisma.auditLog.create({ data: auditEntry });

    // 2. Stream to monitoring (high-priority events)
    if (entry.level === 'ERROR' || entry.level === 'CRITICAL') {
      await this.streamToMonitoring(auditEntry);
    }

    // 3. Cache recent entries for quick access
    await this.redisService.redis.lpush(
      `audit:recent:${entry.userId || 'system'}`,
      JSON.stringify(auditEntry)
    );
    await this.redisService.redis.ltrim(
      `audit:recent:${entry.userId || 'system'}`,
      0,
      99 // Keep last 100 entries
    );
  }

  async getAuditTrail(filter: {
    userId?: string;
    projectId?: string;
    action?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }): Promise<AuditLog[]> {
    return this.prisma.auditLog.findMany({
      where: {
        userId: filter.userId,
        projectId: filter.projectId,
        action: filter.action ? { contains: filter.action } : undefined,
        timestamp: {
          gte: filter.startDate,
          lte: filter.endDate,
        },
      },
      orderBy: { timestamp: 'desc' },
      take: filter.limit || 100,
    });
  }

  private sanitizeMetadata(metadata?: Record<string, any>): Record<string, any> {
    if (!metadata) return {};
    
    const sensitive = ['password', 'token', 'secret', 'key', 'credential'];
    const sanitized = { ...metadata };
    
    for (const key of Object.keys(sanitized)) {
      if (sensitive.some(s => key.toLowerCase().includes(s))) {
        sanitized[key] = '[REDACTED]';
      }
    }
    
    return sanitized;
  }
}
```

## 9.6 SECURITY MONITORING & INCIDENT RESPONSE

### Security Monitoring Service
```typescript
@Injectable()
export class SecurityMonitoringService {
  constructor(
    private readonly auditLogger: AuditLogger,
    private readonly alertService: AlertService,
    private readonly redisService: RedisService,
  ) {}

  async detectAnomalies(): Promise<void> {
    // 1. Monitor failed login attempts
    await this.detectBruteForceAttacks();
    
    // 2. Monitor suspicious code patterns
    await this.detectMaliciousCodeAttempts();
    
    // 3. Monitor resource abuse
    await this.detectResourceAbuse();
    
    // 4. Monitor data access patterns
    await this.detectUnusualDataAccess();
  }

  private async detectBruteForceAttacks(): Promise<void> {
    const suspiciousIPs = await this.redisService.redis.keys('rate_limit:*:auth');
    
    for (const key of suspiciousIPs) {
      const attempts = await this.redisService.redis.get(key);
      if (parseInt(attempts) > 50) { // 50 failed attempts in window
        const ip = key.split(':')[2];
        
        await this.alertService.createAlert({
          type: 'BRUTE_FORCE_DETECTED',
          severity: 'HIGH',
          message: `Brute force attack detected from IP: ${ip}`,
          metadata: { ip, attempts: parseInt(attempts) },
        });
        
        // Auto-block IP
        await this.blockIP(ip, 'Automated block - brute force detection');
      }
    }
  }

  private async detectMaliciousCodeAttempts(): Promise<void> {
    // Query recent security violations
    const violations = await this.auditLogger.getAuditTrail({
      action: 'SECURITY_VIOLATION',
      startDate: new Date(Date.now() - 60 * 60 * 1000), // Last hour
    });
    
    // Group by user
    const userViolations = violations.reduce((acc, v) => {
      if (v.userId) {
        acc[v.userId] = (acc[v.userId] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    
    // Alert on repeated violations
    for (const [userId, count] of Object.entries(userViolations)) {
      if (count >= 5) {
        await this.alertService.createAlert({
          type: 'REPEATED_SECURITY_VIOLATIONS',
          severity: 'HIGH',
          message: `User ${userId} has ${count} security violations in the last hour`,
          metadata: { userId, violationCount: count },
        });
        
        // Temporarily suspend user
        await this.suspendUser(userId, 'Automated suspension - security violations');
      }
    }
  }

  async blockIP(ip: string, reason: string): Promise<void> {
    await this.redisService.set(`blocked_ip:${ip}`, {
      reason,
      blockedAt: new Date(),
      blockedBy: 'system',
    }, 24 * 60 * 60); // 24 hour block
    
    await this.auditLogger.log({
      action: 'IP_BLOCKED',
      level: 'WARN',
      metadata: { ip, reason },
    });
  }

  async suspendUser(userId: string, reason: string): Promise<void> {
    // Implementation for user suspension
    await this.auditLogger.log({
      action: 'USER_SUSPENDED',
      userId,
      level: 'CRITICAL',
      metadata: { reason, suspendedBy: 'system' },
    });
  }
}
```

## 9.7 COMPLIANCE REQUIREMENTS

### SOC 2 Type II Compliance
```typescript
const SOC2_CONTROLS = {
  CC1: {
    name: 'Control Environment',
    requirements: [
      'Board oversight and governance',
      'Management responsibility and accountability',
      'Security policies and procedures',
      'Risk assessment processes',
    ],
    implementation: [
      'Documented security policies',
      'Regular security training',
      'Background checks for employees',
      'Incident response procedures',
    ],
  },
  
  CC2: {
    name: 'Communication and Information',
    requirements: [
      'Security information communication',
      'System information requirements',
      'External communications',
    ],
    implementation: [
      'Security awareness training',
      'Documented system boundaries',
      'Third-party risk management',
    ],
  },
  
  CC6: {
    name: 'Logical and Physical Access Controls',
    requirements: [
      'User access management',
      'Authentication and authorization',
      'Physical security',
    ],
    implementation: [
      'RBAC system',
      'MFA enforcement',
      'Data center security controls',
    ],
  },
  
  CC7: {
    name: 'System Operations',
    requirements: [
      'Change management',
      'Backup and recovery',
      'System monitoring',
    ],
    implementation: [
      'Automated deployments with approvals',
      'Regular backups and recovery testing',
      'Comprehensive monitoring and alerting',
    ],
  },
};
```

### PCI DSS Compliance (for Zhex Checkout Integration)
```typescript
const PCI_DSS_REQUIREMENTS = {
  requirement1: {
    name: 'Install and maintain firewall configuration',
    implementation: [
      'Web Application Firewall (WAF)',
      'Network segmentation',
      'Firewall rule management',
    ],
  },
  
  requirement3: {
    name: 'Protect stored cardholder data',
    implementation: [
      'Strong encryption (AES-256)',
      'Key management system',
      'No storage of sensitive authentication data',
    ],
    note: 'Primary PAN handled by Zhex core system',
  },
  
  requirement4: {
    name: 'Encrypt transmission of cardholder data',
    implementation: [
      'TLS 1.3 for all communications',
      'Certificate management',
      'End-to-end encryption',
    ],
  },
  
  requirement6: {
    name: 'Develop secure systems and applications',
    implementation: [
      'Secure coding standards',
      'Regular security testing',
      'Vulnerability management',
    ],
  },
  
  requirement8: {
    name: 'Identify and authenticate access',
    implementation: [
      'Unique user identification',
      'Strong authentication (MFA)',
      'Password policies',
    ],
  },
  
  requirement10: {
    name: 'Track and monitor access',
    implementation: [
      'Comprehensive audit logging',
      'Log monitoring and analysis',
      'Secure log storage',
    ],
  },
};
```
