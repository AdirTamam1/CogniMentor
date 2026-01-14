import { User, Exercise, Gender, Group, CubeColor } from './types';
import { SERVER_MOCK_DATA } from './serverMockData';

export const SYSTEM_USERS = SERVER_MOCK_DATA.systemUsers;

export const MOCK_USERS: User[] = SERVER_MOCK_DATA.participants.map(u => ({
    ...u,
    gender: u.gender as Gender,
    group: u.group as Group,
    status: u.status as 'Active' | 'Inactive'
}));

export const AVATARS = SERVER_MOCK_DATA.avatars;

// Helper to ensure deep types match for exercises
export const MOCK_EXERCISES: Exercise[] = SERVER_MOCK_DATA.exercises.map(ex => ({
    ...ex,
    boards: ex.boards as [any, any, any], // simplified casting for mock
    targetBoard: ex.targetBoard as any
}));