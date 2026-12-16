// Explicit storage contract. Joined UI fields never reach database mutations.
export const COLLECTIONS = {
  "settings": {
    "table": "school_settings",
    "columns": [
      "id",
      "name",
      "logo_url",
      "school_code",
      "registration_number",
      "affiliation_number",
      "board",
      "address",
      "city",
      "state",
      "country",
      "phone",
      "email",
      "website",
      "principal_name",
      "vice_principal_name",
      "motto",
      "primary_color",
      "secondary_color",
      "school_timing",
      "working_days",
      "created_at",
      "updated_at",
      "currency_symbol",
      "currency_code",
      "date_format",
      "institution_type",
      "period_schedule"
    ]
  },
  "modules": {
    "table": "school_modules",
    "columns": [
      "id",
      "module_key",
      "name",
      "description",
      "is_core",
      "is_enabled",
      "dependencies",
      "icon",
      "display_order",
      "created_at",
      "updated_at"
    ]
  },
  "academic_years": {
    "table": "academic_years",
    "columns": [
      "id",
      "name",
      "start_date",
      "end_date",
      "status",
      "is_current",
      "created_at",
      "updated_at"
    ]
  },
  "teachers": {
    "table": "teachers",
    "columns": [
      "id",
      "user_id",
      "photo_url",
      "first_name",
      "last_name",
      "employee_id",
      "date_of_birth",
      "gender",
      "phone",
      "email",
      "address",
      "joining_date",
      "designation",
      "department",
      "employment_type",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "classes": {
    "table": "classes",
    "columns": [
      "id",
      "name",
      "code",
      "display_order",
      "academic_year_id",
      "class_teacher_id",
      "description",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "sections": {
    "table": "sections",
    "columns": [
      "id",
      "class_id",
      "name",
      "code",
      "class_teacher_id",
      "room",
      "capacity",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "subjects": {
    "table": "subjects",
    "columns": [
      "id",
      "name",
      "code",
      "class_id",
      "section_id",
      "teacher_id",
      "max_marks",
      "passing_marks",
      "weightage",
      "subject_type",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "students": {
    "table": "students",
    "columns": [
      "id",
      "photo_url",
      "first_name",
      "middle_name",
      "last_name",
      "date_of_birth",
      "gender",
      "blood_group",
      "student_id",
      "admission_number",
      "admission_date",
      "roll_number",
      "nationality",
      "category",
      "religion",
      "father_name",
      "mother_name",
      "guardian_name",
      "father_phone",
      "mother_phone",
      "guardian_phone",
      "father_email",
      "mother_email",
      "guardian_email",
      "guardian_relationship",
      "primary_guardian",
      "emergency_contact",
      "emergency_contact_number",
      "emergency_relationship",
      "phone",
      "email",
      "address_line1",
      "address_line2",
      "village_town",
      "district",
      "state",
      "pin_code",
      "country",
      "medical_condition",
      "allergies",
      "medications",
      "emergency_medical_notes",
      "doctor_name",
      "doctor_phone",
      "special_requirements",
      "government_id",
      "previous_school",
      "previous_class",
      "transfer_certificate_number",
      "scholarship",
      "scholarship_details",
      "remarks",
      "status",
      "created_at",
      "updated_at",
      "elective_subject_ids"
    ]
  },
  "parents": {
    "table": "parents",
    "columns": [
      "id",
      "user_id",
      "name",
      "relationship",
      "phone",
      "email",
      "address",
      "occupation",
      "primary_contact",
      "portal_status",
      "created_at",
      "updated_at"
    ]
  },
  "parent_students": {
    "table": "parent_students",
    "columns": [
      "id",
      "parent_id",
      "student_id",
      "relationship",
      "created_at"
    ]
  },
  "enrollments": {
    "table": "enrollments",
    "columns": [
      "id",
      "student_id",
      "academic_year_id",
      "class_id",
      "section_id",
      "roll_number",
      "admission_type",
      "house",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "attendance": {
    "table": "attendance",
    "columns": [
      "id",
      "student_id",
      "class_id",
      "section_id",
      "subject_id",
      "date",
      "period",
      "status",
      "remarks",
      "marked_by",
      "created_at",
      "updated_at"
    ]
  },
  "homework": {
    "table": "homework",
    "columns": [
      "id",
      "title",
      "description",
      "instructions",
      "class_id",
      "section_id",
      "subject_id",
      "teacher_id",
      "assigned_date",
      "due_date",
      "max_marks",
      "attachment_url",
      "submission_required",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "homework_submissions": {
    "table": "homework_submissions",
    "columns": [
      "id",
      "homework_id",
      "student_id",
      "content",
      "attachment_url",
      "marks",
      "feedback",
      "status",
      "submitted_at",
      "reviewed_at",
      "created_at"
    ]
  },
  "tests": {
    "table": "tests",
    "columns": [
      "id",
      "name",
      "class_id",
      "section_id",
      "subject_id",
      "teacher_id",
      "date",
      "max_marks",
      "passing_marks",
      "duration",
      "instructions",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "test_results": {
    "table": "test_results",
    "columns": [
      "id",
      "test_id",
      "student_id",
      "marks",
      "percentage",
      "grade",
      "remarks",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "exams": {
    "table": "exams",
    "columns": [
      "id",
      "name",
      "exam_type",
      "academic_year_id",
      "description",
      "start_date",
      "end_date",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "exam_subjects": {
    "table": "exam_subjects",
    "columns": [
      "id",
      "exam_id",
      "subject_id",
      "class_id",
      "section_id",
      "date",
      "start_time",
      "end_time",
      "max_marks",
      "passing_marks",
      "room",
      "invigilator_id",
      "created_at"
    ]
  },
  "exam_results": {
    "table": "exam_results",
    "columns": [
      "id",
      "exam_id",
      "student_id",
      "subject_id",
      "marks",
      "grade",
      "remarks",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "grades": {
    "table": "grades",
    "columns": [
      "id",
      "name",
      "min_percentage",
      "max_percentage",
      "description",
      "is_passing",
      "display_order",
      "created_at"
    ]
  },
  "fee_categories": {
    "table": "fee_categories",
    "columns": [
      "id",
      "name",
      "description",
      "is_active",
      "created_at"
    ]
  },
  "fee_structures": {
    "table": "fee_structures",
    "columns": [
      "id",
      "academic_year_id",
      "class_id",
      "fee_category_id",
      "frequency",
      "amount",
      "due_date",
      "late_fee",
      "discount_allowed",
      "created_at",
      "updated_at"
    ]
  },
  "student_fees": {
    "table": "student_fees",
    "columns": [
      "id",
      "student_id",
      "academic_year_id",
      "fee_structure_id",
      "amount",
      "discount",
      "final_amount",
      "paid",
      "pending",
      "due_date",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "payments": {
    "table": "payments",
    "columns": [
      "id",
      "student_id",
      "student_fee_id",
      "amount",
      "payment_date",
      "payment_method",
      "reference_number",
      "remarks",
      "recorded_by",
      "created_at"
    ]
  },
  "receipts": {
    "table": "receipts",
    "columns": [
      "id",
      "receipt_number",
      "payment_id",
      "student_id",
      "amount",
      "balance",
      "created_at"
    ]
  },
  "notices": {
    "table": "notices",
    "columns": [
      "id",
      "title",
      "content",
      "audience",
      "class_id",
      "section_id",
      "publish_date",
      "expiry_date",
      "attachment_url",
      "priority",
      "status",
      "author_id",
      "created_at",
      "updated_at"
    ]
  },
  "timetable": {
    "table": "timetables",
    "columns": [
      "id",
      "class_id",
      "section_id",
      "subject_id",
      "teacher_id",
      "day",
      "period",
      "start_time",
      "end_time",
      "room",
      "academic_year_id",
      "created_at",
      "updated_at"
    ]
  },
  "study_materials": {
    "table": "study_materials",
    "columns": [
      "id",
      "title",
      "description",
      "class_id",
      "section_id",
      "subject_id",
      "material_type",
      "file_url",
      "external_url",
      "publish_date",
      "teacher_id",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "documents": {
    "table": "documents",
    "columns": [
      "id",
      "name",
      "document_type",
      "owner_type",
      "owner_id",
      "file_url",
      "issue_date",
      "expiry_date",
      "visibility",
      "uploaded_by",
      "created_at",
      "updated_at"
    ]
  },
  "certificates": {
    "table": "certificates",
    "columns": [
      "id",
      "certificate_type",
      "student_id",
      "certificate_number",
      "issue_date",
      "purpose",
      "remarks",
      "signatory",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "admissions": {
    "table": "admissions",
    "columns": [
      "id",
      "application_number",
      "student_name",
      "date_of_birth",
      "gender",
      "parent_name",
      "parent_phone",
      "parent_email",
      "previous_school",
      "applying_class_id",
      "application_date",
      "documents_url",
      "status",
      "remarks",
      "created_at",
      "updated_at"
    ]
  },
  "books": {
    "table": "books",
    "columns": [
      "id",
      "title",
      "isbn",
      "author",
      "publisher",
      "category",
      "edition",
      "year",
      "language",
      "price",
      "total_copies",
      "available_copies",
      "created_at",
      "updated_at"
    ]
  },
  "library_transactions": {
    "table": "library_transactions",
    "columns": [
      "id",
      "student_id",
      "book_id",
      "issue_date",
      "due_date",
      "returned_date",
      "issued_by",
      "status",
      "fine",
      "created_at",
      "updated_at"
    ]
  },
  "vehicles": {
    "table": "vehicles",
    "columns": [
      "id",
      "vehicle_number",
      "vehicle_type",
      "capacity",
      "driver_name",
      "driver_phone",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "routes": {
    "table": "routes",
    "columns": [
      "id",
      "name",
      "vehicle_id",
      "description",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "stops": {
    "table": "stops",
    "columns": [
      "id",
      "route_id",
      "name",
      "pickup_time",
      "drop_time",
      "location",
      "display_order",
      "created_at"
    ]
  },
  "student_transport": {
    "table": "student_transport",
    "columns": [
      "id",
      "student_id",
      "route_id",
      "stop_id",
      "vehicle_id",
      "start_date",
      "end_date",
      "status",
      "created_at",
      "updated_at"
    ]
  },
  "leave_requests": {
    "table": "leave_requests",
    "columns": [
      "id",
      "user_id",
      "leave_type",
      "start_date",
      "end_date",
      "reason",
      "status",
      "approved_by",
      "created_at",
      "updated_at"
    ]
  },
  "audit_logs": {
    "table": "audit_logs",
    "columns": [
      "id",
      "actor_id",
      "action",
      "entity",
      "entity_id",
      "metadata",
      "created_at"
    ]
  },
  "class_notes": {
    "table": "class_notes",
    "columns": [
      "section_id", "teacher_name", "attachment_url", "attachment_name", "attachment_size",
      "id",
      "title",
      "content",
      "class_id",
      "subject_id",
      "teacher_id",
      "created_at"
    ]
  }
} as const;

export type CollectionKey = keyof typeof COLLECTIONS;
