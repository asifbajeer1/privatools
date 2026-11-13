# Encrypted PDF regression fixtures

These synthetic one-page PDFs contain no user data. They were generated locally with the preserved `@cantoo/pdf-lib` 2.11.1 recovery dependency, using AES-128 and AES-256, and dummy user/owner passwords. Each encrypted page contains the sentinel `PRIVATOOLS_ENCRYPTED_FIXTURE_SECRET`; it is encrypted in the PDF stream and does not occur in the fixture bytes. The application must reject these test inputs because its `pdf-lib` 1.17.1 parser does not support encrypted documents.

SHA-256:

- `encrypted-aes128.pdf`: `9de42a99b2100629d73e466a15a570e58791a34cf98575cfbd865920daa653fc`
- `encrypted-aes256.pdf`: `d3a15586869f9abf64a6a5ebdcb850329c9a0c93636d9784a1005fd71d489626`

The tool does not offer a password field or attempt decryption. It reports a generic unsupported-or-damaged-file error, keeps the selected file available to the user, and produces no output file.
