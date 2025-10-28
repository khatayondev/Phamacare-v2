import { createContext, useContext, useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { projectId, publicAnonKey } from '../utils/supabase/info';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'Admin' | 'Pharmacist' | 'Accountant';
  status: 'active' | 'inactive' | 'suspended';
  createdAt: string;
  lastLogin?: string;
  createdBy?: string;
}

interface AuditLog {
  id: string;
  userId: string;
  action: string;
  resource: string;
  details: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string; user?: User }>;
  signOut: () => Promise<void>;
  createUser: (userData: {
    email: string;
    password: string;
    name: string;
    role: 'Pharmacist' | 'Accountant';
  }) => Promise<{ error?: string; user?: User }>;
  updateUserStatus: (userId: string, status: 'active' | 'inactive' | 'suspended') => Promise<{ error?: string }>;
  deleteUser: (userId: string) => Promise<{ error?: string }>;
  getUsers: () => Promise<{ error?: string; users?: User[] }>;
  getAuditLogs: (filters?: {
    userId?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
  }) => Promise<{ error?: string; logs?: AuditLog[] }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey
);

// Security utilities
class SecurityUtils {
  static async hashPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + 'pharmacare_salt_2024');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    const passwordHash = await this.hashPassword(password);
    return passwordHash === hash;
  }

  static validatePassword(password: string): { valid: boolean; message?: string } {
    if (password.length < 8) {
      return { valid: false, message: 'Password must be at least 8 characters long' };
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return { valid: false, message: 'Password must contain at least one lowercase letter' };
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return { valid: false, message: 'Password must contain at least one uppercase letter' };
    }
    if (!/(?=.*\d)/.test(password)) {
      return { valid: false, message: 'Password must contain at least one number' };
    }
    return { valid: true };
  }

  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static generateSecureId(): string {
    return crypto.randomUUID();
  }

  static getClientInfo() {
    return {
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
    };
  }
}

// Audit logging service
class AuditService {
  static async log(
    userId: string,
    action: string,
    resource: string,
    details: Record<string, any> = {}
  ): Promise<void> {
    try {
      const auditLog: AuditLog = {
        id: SecurityUtils.generateSecureId(),
        userId,
        action,
        resource,
        details,
        ...SecurityUtils.getClientInfo(),
        timestamp: new Date().toISOString(),
      };

      // Store in Supabase
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/audit-logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify(auditLog),
      });

      if (!response.ok) {
        console.error('Failed to log audit event:', await response.text());
      }
    } catch (error) {
      console.error('Audit logging error:', error);
    }
  }
}

export function SecureAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      // Check for existing session
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        const userData: User = {
          id: session.user.id,
          email: session.user.email!,
          name: session.user.user_metadata.name || session.user.email!,
          role: session.user.user_metadata.role || 'Pharmacist',
          status: 'active',
          createdAt: session.user.created_at,
          lastLogin: new Date().toISOString(),
        };
        setUser(userData);
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const userData: User = {
            id: session.user.id,
            email: session.user.email!,
            name: session.user.user_metadata.name || session.user.email!,
            role: session.user.user_metadata.role || 'Pharmacist',
            status: 'active',
            createdAt: session.user.created_at,
            lastLogin: new Date().toISOString(),
          };
          setUser(userData);
          
          // Log successful login
          await AuditService.log(
            userData.id,
            'LOGIN',
            'AUTH',
            { email: userData.email, role: userData.role }
          );
        } else if (event === 'SIGNED_OUT') {
          if (user) {
            await AuditService.log(user.id, 'LOGOUT', 'AUTH', {});
          }
          setUser(null);
        }
      });

    } catch (error) {
      console.error('Auth initialization error:', error);
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string): Promise<{ error?: string; user?: User }> => {
    try {
      // Validate input
      if (!email || !password) {
        return { error: 'Email and password are required' };
      }

      if (!SecurityUtils.validateEmail(email)) {
        return { error: 'Invalid email format' };
      }

      // Attempt sign in with Supabase
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase().trim(),
        password,
      });

      if (error) {
        // Log failed login attempt
        await AuditService.log(
          'anonymous',
          'LOGIN_FAILED',
          'AUTH',
          { email, error: error.message }
        );
        
        return { error: error.message };
      }

      if (!data.user) {
        return { error: 'Authentication failed' };
      }

      // Check if user is active
      const userStatus = data.user.user_metadata.status || 'active';
      if (userStatus !== 'active') {
        await supabase.auth.signOut();
        return { error: `Account is ${userStatus}. Contact an administrator.` };
      }

      const userData: User = {
        id: data.user.id,
        email: data.user.email!,
        name: data.user.user_metadata.name || data.user.email!,
        role: data.user.user_metadata.role || 'Pharmacist',
        status: userStatus,
        createdAt: data.user.created_at,
        lastLogin: new Date().toISOString(),
      };

      return { user: userData };
    } catch (error) {
      console.error('Sign in error:', error);
      return { error: 'An unexpected error occurred during sign in' };
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      if (user) {
        await AuditService.log(user.id, 'LOGOUT', 'AUTH', {});
      }
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const createUser = async (userData: {
    email: string;
    password: string;
    name: string;
    role: 'Pharmacist' | 'Accountant';
  }): Promise<{ error?: string; user?: User }> => {
    try {
      // Only admins can create users
      if (!user || user.role !== 'Admin') {
        return { error: 'Unauthorized. Only administrators can create user accounts.' };
      }

      // Validate input data
      if (!userData.email || !userData.password || !userData.name || !userData.role) {
        return { error: 'All fields are required' };
      }

      if (!SecurityUtils.validateEmail(userData.email)) {
        return { error: 'Invalid email format' };
      }

      const passwordValidation = SecurityUtils.validatePassword(userData.password);
      if (!passwordValidation.valid) {
        return { error: passwordValidation.message };
      }

      if (!['Pharmacist', 'Accountant'].includes(userData.role)) {
        return { error: 'Invalid role. Only Pharmacist and Accountant roles are allowed.' };
      }

      // Create user via server endpoint
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/auth/create-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify({
          ...userData,
          email: userData.email.toLowerCase().trim(),
          createdBy: user.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        return { error: errorData.error || 'Failed to create user account' };
      }

      const { user: newUser } = await response.json();

      // Log user creation
      await AuditService.log(
        user.id,
        'CREATE_USER',
        'USER_MANAGEMENT',
        {
          createdUserId: newUser.id,
          createdUserEmail: newUser.email,
          createdUserRole: newUser.role,
        }
      );

      return { user: newUser };
    } catch (error) {
      console.error('Create user error:', error);
      return { error: 'An unexpected error occurred while creating the user' };
    }
  };

  const updateUserStatus = async (userId: string, status: 'active' | 'inactive' | 'suspended'): Promise<{ error?: string }> => {
    try {
      if (!user || user.role !== 'Admin') {
        return { error: 'Unauthorized. Only administrators can update user status.' };
      }

      if (userId === user.id) {
        return { error: 'Cannot modify your own account status.' };
      }

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/users/${userId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify({ status, updatedBy: user.id }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        return { error: errorData.error || 'Failed to update user status' };
      }

      // Log status change
      await AuditService.log(
        user.id,
        'UPDATE_USER_STATUS',
        'USER_MANAGEMENT',
        { targetUserId: userId, newStatus: status }
      );

      return {};
    } catch (error) {
      console.error('Update user status error:', error);
      return { error: 'An unexpected error occurred while updating user status' };
    }
  };

  const deleteUser = async (userId: string): Promise<{ error?: string }> => {
    try {
      if (!user || user.role !== 'Admin') {
        return { error: 'Unauthorized. Only administrators can delete user accounts.' };
      }

      if (userId === user.id) {
        return { error: 'Cannot delete your own account.' };
      }

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        return { error: errorData.error || 'Failed to delete user account' };
      }

      // Log user deletion
      await AuditService.log(
        user.id,
        'DELETE_USER',
        'USER_MANAGEMENT',
        { deletedUserId: userId }
      );

      return {};
    } catch (error) {
      console.error('Delete user error:', error);
      return { error: 'An unexpected error occurred while deleting the user' };
    }
  };

  const getUsers = async (): Promise<{ error?: string; users?: User[] }> => {
    try {
      if (!user || user.role !== 'Admin') {
        return { error: 'Unauthorized. Only administrators can view user accounts.' };
      }

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/users`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        return { error: errorData.error || 'Failed to fetch users' };
      }

      const { users: userList } = await response.json();
      return { users: userList };
    } catch (error) {
      console.error('Get users error:', error);
      return { error: 'An unexpected error occurred while fetching users' };
    }
  };

  const getAuditLogs = async (filters?: {
    userId?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{ error?: string; logs?: AuditLog[] }> => {
    try {
      if (!user || user.role !== 'Admin') {
        return { error: 'Unauthorized. Only administrators can view audit logs.' };
      }

      const params = new URLSearchParams();
      if (filters?.userId) params.append('userId', filters.userId);
      if (filters?.action) params.append('action', filters.action);
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-3e7703d4/audit-logs?${params}`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        return { error: errorData.error || 'Failed to fetch audit logs' };
      }

      const { logs } = await response.json();
      return { logs };
    } catch (error) {
      console.error('Get audit logs error:', error);
      return { error: 'An unexpected error occurred while fetching audit logs' };
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    signIn,
    signOut,
    createUser,
    updateUserStatus,
    deleteUser,
    getUsers,
    getAuditLogs,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useSecureAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useSecureAuth must be used within a SecureAuthProvider');
  }
  return context;
}