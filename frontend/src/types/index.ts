export type RubricType = 'EXAMEN' | 'TAREA' | 'PROYECTO' | 'PARTICIPACION';
export type DocCategory = 'IDENTIFICACION' | 'CERTIFICADOS' | 'INFORMES' | 'MEDICO' | 'OTRO';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'DOCENTE' | 'ADMIN';
  national_id?: string | null;
  avatar_url?: string | null;
}

export interface Rubric {
  id: string;
  subject_id: string;
  title: string;
  type: RubricType;
  weight_points: number;
  sort_order: number;
}

export interface Subject {
  id: string;
  user_id?: string;
  name: string;
  code?: string | null;
  max_score: number;
  passing_score: number;
  enrollments_count?: number;
  rubrics?: Rubric[];
  created_at?: string;
}

export interface Student {
  id: string;
  national_id?: string | null;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  birth_date?: string | null;
  avatar_url?: string | null;
  documents_count?: number;
  final_average?: number;
  enrollments?: Enrollment[];
  documents?: Document[];
}

export interface Enrollment {
  id: string;
  student_id: string;
  subject_id: string;
  status: 'ACTIVO' | 'RETIRADO';
  subject?: Subject;
}

export interface Document {
  id: string;
  student_id: string;
  title: string;
  category: DocCategory;
  file_path: string;
  mime_type?: string | null;
  file_size?: number | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  type: 'INFO' | 'WARNING' | 'SUCCESS' | 'ERROR';
  link?: string | null;
  created_at: string;
}

// Estructura de la matriz de notas
export interface MatrixCell {
  student_id: string;
  rubric_id: string;
  score: number;
  comments?: string | null;
}

export interface MatrixRow {
  id: string;
  national_id: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  scores: Record<string, number>; // rubric_id -> score
  total: number;
  percentage: number;
}

export interface MatrixData {
  subject: Pick<Subject, 'id' | 'name' | 'code' | 'max_score' | 'passing_score'>;
  rubrics: Rubric[];
  rows: MatrixRow[];
}

export interface RosterStudent {
  enrollment_id: string;
  id: string;
  national_id?: string | null;
  full_name: string;
  status: 'ACTIVO' | 'RETIRADO';
}

export type BackupFrequency = 'off' | 'daily' | 'weekly' | 'monthly';

export interface Backup {
  id: string;
  filename: string;
  path: string;
  size: number;
  type: 'manual' | 'auto';
  created_at: string;
}

export interface UserSettings {
  backup_frequency: BackupFrequency;
  last_backup_at?: string | null;
  weekly_report_enabled?: boolean;
  report_email?: string | null;
  last_report_at?: string | null;
}

export type AttendanceStatus = 'PRESENTE' | 'AUSENTE' | 'TARDE' | 'JUSTIFICADO';

export interface AttendanceStudent {
  id: string;
  national_id?: string | null;
  full_name: string;
}

export interface AttendanceSession {
  id: string;
  date: string;
  topic?: string | null;
  notes?: string | null;
  records: Record<string, { status: AttendanceStatus; note?: string | null }>;
}

export interface AttendanceData {
  subject: Pick<Subject, 'id' | 'name' | 'code'>;
  students: AttendanceStudent[];
  sessions: AttendanceSession[];
  statuses: AttendanceStatus[];
}

export interface AttendanceSummaryItem {
  id: string;
  full_name: string;
  national_id?: string | null;
  presente: number;
  ausente: number;
  tarde: number;
  justificado: number;
  total_sessions: number;
  percentage: number;
}
