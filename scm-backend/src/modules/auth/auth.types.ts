export type UserRole = 'admin' | 'customer' | 'warehouse' | 'delivery_agent';

export type PublicUser = {
    id: number;
    email: string;
    role: UserRole;
    is_active: boolean;
    created_at: string;
    updated_at: string;
};

export type RegisterInput = {
    email: string;
    password: string;
};

export type UserRecord = Omit<PublicUser, 'is_active'> & {
    is_active: number;
};