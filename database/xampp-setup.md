# XAMPP MySQL Setup

1. Open XAMPP Control Panel.
2. Start `Apache` and `MySQL`.
3. Open `http://localhost/phpmyadmin`.
4. Go to the `Import` tab.
5. Choose `database/schema.sql`.
6. Click `Import`.

The Node backend uses these default XAMPP settings:

```text
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=school_fee_payment
```

If your XAMPP MySQL password is different, start the backend with environment variables before running `npm.cmd run dev`.
