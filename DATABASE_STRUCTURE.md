# Database Structure

This document describes the schema created by the Laravel migrations in `backend/database/migrations`.

## Database overview

| Table | Purpose |
| --- | --- |
| `users` | User accounts and organization hierarchy |
| `password_reset_tokens` | Password reset requests |
| `sessions` | Laravel database sessions |
| `departments` | Departments |
| `offices` | Offices and their morning/afternoon schedules |
| `roles` | Dynamic RBAC roles |
| `permissions` | Available permissions |
| `role_permissions` | Role-to-permission assignments |
| `user_roles` | User-to-role assignments |
| `user_permissions` | Direct user permission overrides |
| `staff_profiles` | Extended staff profile information |
| `staff_positions` | Department-managed staff positions |
| `personal_access_tokens` | Sanctum API tokens |
| `notifications` | Laravel application notifications |
| `company_ip_addresses` | Authorized company IP addresses |
| `attendances` | Attendance records |
| `permission_requests` | Personal/time-off permission requests |
| `permission_photos` | Permission request evidence |
| `field_work_requests` | Field-work requests |
| `field_work_photos` | Field-work evidence |
| `request_approvals` | Approval/rejection history for polymorphic requests |
| `activity_logs` | Audit/activity records |
| `assignment_titles` | Department assignment titles |
| `cache` / `cache_locks` | Laravel cache storage |
| `jobs` / `job_batches` / `failed_jobs` | Laravel queue storage |

## Main tables

### users

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | BIGINT | Primary key |
| `name` | VARCHAR | Required |
| `email` | VARCHAR | Required, unique |
| `email_verified_at` | TIMESTAMP | Nullable |
| `password` | VARCHAR | Required |
| `remember_token` | VARCHAR | Nullable |
| `username` | VARCHAR(60) | Nullable, unique |
| `level` | VARCHAR(20) | Default `staff`, indexed |
| `department_id` | BIGINT | Nullable, foreign key to `departments.id` |
| `office_id` | BIGINT | Nullable, foreign key to `offices.id` |
| `staff_position_id` | BIGINT | Nullable, foreign key to `staff_positions.id` |
| `employee_code` | VARCHAR(40) | Nullable, unique |
| `job_title` | VARCHAR | Nullable |
| `phone` | VARCHAR(30) | Nullable |
| `avatar_path` | VARCHAR | Nullable |
| `is_active` | BOOLEAN | Default true, indexed |
| `last_login_at` | TIMESTAMP | Nullable |
| `created_at` / `updated_at` | TIMESTAMP | Nullable |
| `deleted_at` | TIMESTAMP | Nullable, soft delete |

### departments

`id`, `name`, `code` (unique), `description`, `email`, `phone`, `address`, `is_active`, `created_at`, `updated_at`, `deleted_at`.

### offices

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | BIGINT | Primary key |
| `department_id` | BIGINT | Foreign key to `departments.id`, cascade delete |
| `name` | VARCHAR | Required |
| `code` | VARCHAR(40) | Required, unique |
| `address` | TEXT | Nullable |
| `city` | VARCHAR | Nullable |
| `phone` | VARCHAR(30) | Nullable |
| `email` | VARCHAR | Nullable |
| `work_start_time` | TIME | Default `08:00:00` |
| `work_end_time` | TIME | Default `17:00:00` |
| `morning_start_time` | TIME | Default `08:00:00` |
| `morning_end_time` | TIME | Default `12:00:00` |
| `afternoon_start_time` | TIME | Default `13:00:00` |
| `afternoon_end_time` | TIME | Default `17:00:00` |
| `is_active` | BOOLEAN | Default true |
| `created_at` / `updated_at` | TIMESTAMP | Nullable |
| `deleted_at` | TIMESTAMP | Nullable, soft delete |

### roles

`id`, `name`, `slug` (unique), `level`, `department_id` (nullable, foreign key), `description`, `is_system`, `created_at`, `updated_at`.

### permissions

`id`, `name`, `slug` (unique), `group`, `description`, `created_at`, `updated_at`.

### role_permissions

`id`, `role_id`, `permission_id`, `created_at`, `updated_at`; unique pair (`role_id`, `permission_id`).

### user_roles

`id`, `user_id`, `role_id`, `created_at`, `updated_at`; unique pair (`user_id`, `role_id`).

### user_permissions

`id`, `user_id`, `permission_id`, `granted`, `created_at`, `updated_at`; unique pair (`user_id`, `permission_id`).

### staff_profiles

`id`, `user_id` (unique foreign key), `employee_code` (unique), `designation`, `date_of_birth`, `gender`, `address`, `city`, `emergency_contact_name`, `emergency_contact_phone`, `join_date`, `photo_path`, `created_at`, `updated_at`.

### staff_positions

`id`, `department_id` (foreign key), `created_by` (nullable foreign key), `title`, `is_active`, `created_at`, `updated_at`; unique pair (`department_id`, `title`). Staff accounts reference a position with nullable `users.staff_position_id`.

### personal_access_tokens

`id`, `tokenable_type`, `tokenable_id`, `name`, `token` (unique), `abilities`, `last_used_at`, `expires_at`, `created_at`, `updated_at`.

### notifications

`id` (UUID), `notifiable_type`, `notifiable_id`, `type`, `data`, `read_at`, `created_at`, `updated_at`.

### company_ip_addresses

`id`, `label`, `ip_address`, `office_id` (nullable), `department_id` (nullable), `created_by` (nullable), `is_active`, `notes`, `created_at`, `updated_at`, `deleted_at`.

### attendances

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | BIGINT | Primary key |
| `user_id` | BIGINT | Foreign key, cascade delete |
| `department_id` | BIGINT | Nullable, foreign key, null on delete |
| `office_id` | BIGINT | Nullable, foreign key, null on delete |
| `attendance_date` | DATE | Required |
| `check_in_at` | TIMESTAMP | Nullable |
| `check_out_at` | TIMESTAMP | Nullable |
| `check_in_at_2` | TIMESTAMP | Nullable |
| `check_out_at_2` | TIMESTAMP | Nullable |
| `check_in_ip` | VARCHAR(45) | Nullable |
| `check_out_ip` | VARCHAR(45) | Nullable |
| `check_in_ip_2` | VARCHAR(45) | Nullable |
| `check_out_ip_2` | VARCHAR(45) | Nullable |
| `status` | VARCHAR(20) | Default `present` |
| `late_minutes` | INTEGER | Default 0 |
| `worked_minutes` | INTEGER | Default 0 |
| `notes` | TEXT | Nullable |
| `created_at` / `updated_at` | TIMESTAMP | Nullable |

Unique pair: (`user_id`, `attendance_date`).

### permission_requests

`id`, `user_id`, `department_id` (nullable), `office_id` (nullable), `type`, `request_date`, `start_time`, `end_time`, `reason`, `description`, `status`, `submitted_at`, `reviewed_by` (nullable), `reviewed_at`, `review_comment`, `created_at`, `updated_at`, `deleted_at`.

### permission_photos

`id`, `permission_request_id`, `path`, `original_name`, `mime_type`, `size`, `created_at`, `updated_at`.

### field_work_requests

`id`, `user_id`, `department_id` (nullable), `office_id` (nullable), `title`, `assignment_title_id` (nullable), `destination`, `work_date`, `start_time`, `expected_end_time`, `description`, `status`, `assigned_by` (nullable), `submitted_at`, `reviewed_by` (nullable), `reviewed_at`, `review_comment`, `created_at`, `updated_at`, `deleted_at`.

### field_work_photos

`id`, `field_work_request_id`, `path`, `original_name`, `mime_type`, `size`, `created_at`, `updated_at`.

### request_approvals

`id`, `requestable_type`, `requestable_id`, `approver_id` (nullable), `action`, `comment`, `created_at`, `updated_at`.

### activity_logs

`id`, `user_id` (nullable), `action`, `description`, `subject_type`, `subject_id`, `ip_address`, `user_agent`, `properties` (JSON), `created_at`, `updated_at`.

### assignment_titles

`id`, `department_id`, `created_by` (nullable), `title`, `is_active`, `created_at`, `updated_at`; unique pair (`department_id`, `title`).

## Removed location columns

Migration `2026_12_15_000003_remove_all_location_tracking_tables.php` removes:

- `permission_requests.latitude`
- `permission_requests.longitude`
- `permission_requests.accuracy`
- `permission_requests.location_address`
- `field_work_requests.latitude`
- `field_work_requests.longitude`
- `field_work_requests.accuracy`
- `field_work_requests.location_address`
- `offices.latitude`
- `offices.longitude`
- Table `attendance_locations`

The migration is reversible. The MySQL/live database must be migrated by running `php artisan migrate --force` in the backend container or by starting Docker Compose and using the backend entrypoint.
