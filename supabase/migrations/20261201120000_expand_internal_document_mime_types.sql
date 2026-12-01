update storage.buckets
set allowed_mime_types = array[
'application/pdf','image/png','image/jpeg','image/webp',
'text/plain','text/markdown','text/html','text/csv',
'application/json','application/zip','application/x-zip-compressed',
'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'
]
where id='puntr-internal-documents';