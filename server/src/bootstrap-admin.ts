import { db } from './db.js'
import { config } from './config.js'

// Create only the first administrator; never reset an existing account on redeploy.
export async function ensureBootstrapAdmin() {
  if (config.seedDemoData) return
  const connection = await db.connect()
  try {
    await connection.query('begin')
    await connection.query('select pg_advisory_xact_lock(22102026, 2001)')
    const existing = await connection.query(`select u.id from users u join roles r on r.id=u.role_id where r.name='Администратор' limit 1`)
    if (!existing.rowCount) {
      const password = config.bootstrapAdminPassword
      if (Buffer.byteLength(password) < 16 || Buffer.byteLength(password) > 72) throw new Error('Для первого запуска задайте BOOTSTRAP_ADMIN_PASSWORD длиной 16–72 байта')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.bootstrapAdminEmail)) throw new Error('Некорректный BOOTSTRAP_ADMIN_EMAIL')
      await connection.query(`insert into users(full_name,email,role_id,status,password_hash)
        values('Администратор',$1,(select id from roles where name='Администратор'),'active',crypt($2,gen_salt('bf',12)))`, [config.bootstrapAdminEmail.toLowerCase(), password])
      await connection.query('insert into user_notification_settings(user_id) select id from users on conflict do nothing')
      await connection.query('insert into user_workspace_settings(user_id) select id from users on conflict do nothing')
    }
    await connection.query('commit')
  } catch (error) { await connection.query('rollback').catch(() => undefined); throw error }
  finally { connection.release() }
}
