import { DepartmentId } from '../types';

export const COMPLEMENTARY_LEVEL = 9;
export const ALL_LEVELS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, COMPLEMENTARY_LEVEL];

export function formatLevelLabel(level?: number): string {
  if (level === COMPLEMENTARY_LEVEL) return 'المستوى التكميلي';
  return `المستوى ${level ?? 1}`;
}

export function formatFullLevelLabel(level?: number): string {
  if (level === COMPLEMENTARY_LEVEL) return 'المستوى التكميلي (تجسيري)';
  return `المستوى التدريبي ${level ?? 1}`;
}

export function formatShortLevelLabel(level?: number): string {
  if (level === COMPLEMENTARY_LEVEL) return 'التكميلي';
  return `م ${level ?? 1}`;
}

export function getDefaultLevelForDepartment(departmentId?: DepartmentId): number {
  return departmentId === 'bridging' ? COMPLEMENTARY_LEVEL : 1;
}
