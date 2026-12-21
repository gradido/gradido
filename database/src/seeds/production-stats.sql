-- Structure of the production data, as counts and distributions only: no names, e-mails,
-- memos, keys or ids leave the database. Read-only. Used to size the seed (100k members).
--
-- Run (on a replica or off-peak; --force goes on past tables/columns production does not have yet):
--   mysql --force --table -u <user> -p gradido_community < production-stats.sql > production-stats.txt 2>&1
--
-- Amounts are bucketed in GDD (amount_gdd4 / 10000).

SET SESSION max_statement_time = 120;

SELECT '== meta ==' AS '';
SELECT VERSION() AS mariadb, NOW() AS taken_at;
SELECT * FROM migrations ORDER BY 1 DESC LIMIT 3;

SELECT '== approximate rows and size of every table ==' AS '';
SELECT table_name, table_rows, ROUND((data_length + index_length) / 1048576) AS mb
FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_rows DESC;

SELECT '== exact row counts ==' AS '';
SELECT 'communities' AS t, COUNT(*) AS n FROM communities;
SELECT 'contributions' AS t, COUNT(*) AS n FROM contributions;
SELECT 'contribution_links' AS t, COUNT(*) AS n FROM contribution_links;
SELECT 'contribution_creation_groups' AS t, COUNT(*) AS n FROM contribution_creation_groups;
SELECT 'contribution_messages' AS t, COUNT(*) AS n FROM contribution_messages;
SELECT 'creachat_threads' AS t, COUNT(*) AS n FROM creachat_threads;
SELECT 'crea_records' AS t, COUNT(*) AS n FROM crea_records;
SELECT 'crea_settings' AS t, COUNT(*) AS n FROM crea_settings;
SELECT 'creation_groups' AS t, COUNT(*) AS n FROM creation_groups;
SELECT 'dlt_transactions' AS t, COUNT(*) AS n FROM dlt_transactions;
SELECT 'events' AS t, COUNT(*) AS n FROM events;
SELECT 'matching_entries' AS t, COUNT(*) AS n FROM matching_entries;
SELECT 'event_matching_entries' AS t, COUNT(*) AS n FROM event_matching_entries;
SELECT 'event_matching_arrivals' AS t, COUNT(*) AS n FROM event_matching_arrivals;
SELECT 'pending_transactions' AS t, COUNT(*) AS n FROM pending_transactions;
SELECT 'project_brandings' AS t, COUNT(*) AS n FROM project_brandings;
SELECT 'transactions' AS t, COUNT(*) AS n FROM transactions;
SELECT 'transaction_reactions' AS t, COUNT(*) AS n FROM transaction_reactions;
SELECT 'transaction_pass_ons' AS t, COUNT(*) AS n FROM transaction_pass_ons;
SELECT 'transaction_links' AS t, COUNT(*) AS n FROM transaction_links;
SELECT 'users' AS t, COUNT(*) AS n FROM users;
SELECT 'user_contacts' AS t, COUNT(*) AS n FROM user_contacts;
SELECT 'user_aliases' AS t, COUNT(*) AS n FROM user_aliases;
SELECT 'user_avatars' AS t, COUNT(*) AS n FROM user_avatars;
SELECT 'user_roles' AS t, COUNT(*) AS n FROM user_roles;
SELECT 'user_favorites' AS t, COUNT(*) AS n FROM user_favorites;
SELECT 'user_notes' AS t, COUNT(*) AS n FROM user_notes;
SELECT 'user_kept_pictures' AS t, COUNT(*) AS n FROM user_kept_pictures;
SELECT 'user_remarks' AS t, COUNT(*) AS n FROM user_remarks;
SELECT 'user_creation_groups' AS t, COUNT(*) AS n FROM user_creation_groups;
SELECT 'foreign_member_avatar_dates' AS t, COUNT(*) AS n FROM foreign_member_avatar_dates;
SELECT 'thank_you_card_settings' AS t, COUNT(*) AS n FROM thank_you_card_settings;
SELECT 'thank_you_cards' AS t, COUNT(*) AS n FROM thank_you_cards;
SELECT 'thank_you_card_payments' AS t, COUNT(*) AS n FROM thank_you_card_payments;
SELECT 'chat_conversations' AS t, COUNT(*) AS n FROM chat_conversations;
SELECT 'chat_conversation_members' AS t, COUNT(*) AS n FROM chat_conversation_members;
SELECT 'chat_messages' AS t, COUNT(*) AS n FROM chat_messages;
SELECT 'chat_message_reactions' AS t, COUNT(*) AS n FROM chat_message_reactions;
SELECT 'chat_message_images' AS t, COUNT(*) AS n FROM chat_message_images;
SELECT 'chat_video_servers' AS t, COUNT(*) AS n FROM chat_video_servers;
SELECT 'thank_you_greetings' AS t, COUNT(*) AS n FROM thank_you_greetings;
SELECT 'thank_you_greeting_pictures' AS t, COUNT(*) AS n FROM thank_you_greeting_pictures;
SELECT 'transaction_pictures' AS t, COUNT(*) AS n FROM transaction_pictures;
SELECT 'transaction_picture_images' AS t, COUNT(*) AS n FROM transaction_picture_images;
SELECT 'support_tickets' AS t, COUNT(*) AS n FROM support_tickets;
SELECT 'support_ticket_messages' AS t, COUNT(*) AS n FROM support_ticket_messages;
SELECT 'lite_sessions' AS t, COUNT(*) AS n FROM lite_sessions;

-- ───────────── members ─────────────

SELECT '== users: foreign / deleted ==' AS '';
SELECT `foreign`, deleted_at IS NOT NULL, COUNT(*) AS n FROM users WHERE 1=1 GROUP BY `foreign`, deleted_at IS NOT NULL ORDER BY `foreign`, deleted_at IS NOT NULL;

SELECT '== users: account_state, first_creation_status ==' AS '';
SELECT account_state, first_creation_status, COUNT(*) AS n FROM users WHERE `foreign` = 0 GROUP BY account_state, first_creation_status ORDER BY account_state, first_creation_status;

SELECT '== users: language ==' AS '';
SELECT language, COUNT(*) AS n FROM users WHERE `foreign` = 0 GROUP BY language ORDER BY language;

SELECT '== users: flags ==' AS '';
SELECT creation_allowed, gms_allowed, humhub_allowed, transfers_in_chat, hideAmountGDD, avatar_visible_to_members, COUNT(*) AS n FROM users WHERE `foreign` = 0 GROUP BY creation_allowed, gms_allowed, humhub_allowed, transfers_in_chat, hideAmountGDD, avatar_visible_to_members ORDER BY creation_allowed, gms_allowed, humhub_allowed, transfers_in_chat, hideAmountGDD, avatar_visible_to_members;

SELECT '== users: referrer / contribution link / password type ==' AS '';
SELECT referrer_id IS NOT NULL, contribution_link_id IS NOT NULL, password_encryption_type, COUNT(*) AS n FROM users WHERE `foreign` = 0 GROUP BY referrer_id IS NOT NULL, contribution_link_id IS NOT NULL, password_encryption_type ORDER BY referrer_id IS NOT NULL, contribution_link_id IS NOT NULL, password_encryption_type;

SELECT '== users: has about_me / location / crea_signature ==' AS '';
SELECT about_me IS NOT NULL AND about_me <> '', location IS NOT NULL, crea_signature IS NOT NULL, COUNT(*) AS n FROM users WHERE `foreign` = 0 GROUP BY about_me IS NOT NULL AND about_me <> '', location IS NOT NULL, crea_signature IS NOT NULL ORDER BY about_me IS NOT NULL AND about_me <> '', location IS NOT NULL, crea_signature IS NOT NULL;

SELECT '== users registered per month ==' AS '';
SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, `foreign`, COUNT(*) AS n FROM users GROUP BY month, `foreign` ORDER BY month;

SELECT '== user_contacts: type, email_checked, opt-in type, deleted ==' AS '';
SELECT type, email_checked, email_opt_in_type_id, deleted_at IS NOT NULL, COUNT(*) AS n FROM user_contacts WHERE 1=1 GROUP BY type, email_checked, email_opt_in_type_id, deleted_at IS NOT NULL ORDER BY type, email_checked, email_opt_in_type_id, deleted_at IS NOT NULL;

SELECT '== user_contacts: phone / country given ==' AS '';
SELECT phone IS NOT NULL, country_code IS NOT NULL, COUNT(*) AS n FROM user_contacts WHERE 1=1 GROUP BY phone IS NOT NULL, country_code IS NOT NULL ORDER BY phone IS NOT NULL, country_code IS NOT NULL;

SELECT '== user_aliases: origin ==' AS '';
SELECT origin, COUNT(*) AS n FROM user_aliases WHERE 1=1 GROUP BY origin ORDER BY origin;

SELECT '== per member: aliases ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_aliases GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: contacts ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_contacts GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== user_roles: role, support_duty ==' AS '';
SELECT role, support_duty, COUNT(*) AS n FROM user_roles WHERE 1=1 GROUP BY role, support_duty ORDER BY role, support_duty;

SELECT '== user_avatars ==' AS '';
SELECT COUNT(*) n, ROUND(AVG(LENGTH(avatar_small))) avg_small_bytes, ROUND(AVG(LENGTH(avatar_full))) avg_full_bytes FROM user_avatars;

SELECT '== communities: foreign, authenticated, verified ==' AS '';
SELECT `foreign`, authenticated_at IS NOT NULL, verified_at IS NOT NULL, COUNT(*) AS n FROM communities WHERE 1=1 GROUP BY `foreign`, authenticated_at IS NOT NULL, verified_at IS NOT NULL ORDER BY `foreign`, authenticated_at IS NOT NULL, verified_at IS NOT NULL;


-- ───────────── contributions ─────────────

SELECT '== contributions: status, type, first_creation, deleted ==' AS '';
SELECT contribution_status, contribution_type, first_creation, deleted_at IS NOT NULL, COUNT(*) AS n FROM contributions WHERE 1=1 GROUP BY contribution_status, contribution_type, first_creation, deleted_at IS NOT NULL ORDER BY contribution_status, contribution_type, first_creation, deleted_at IS NOT NULL;

SELECT '== contributions: from contribution link / moderator created / resubmission ==' AS '';
SELECT contribution_link_id IS NOT NULL, moderator_id IS NOT NULL, resubmission_at IS NOT NULL, COUNT(*) AS n FROM contributions WHERE 1=1 GROUP BY contribution_link_id IS NOT NULL, moderator_id IS NOT NULL, resubmission_at IS NOT NULL ORDER BY contribution_link_id IS NOT NULL, moderator_id IS NOT NULL, resubmission_at IS NOT NULL;

SELECT '== contributions: amount (GDD) ==' AS '';
SELECT CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END AS gdd, COUNT(*) AS n FROM contributions WHERE 1=1 GROUP BY CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END ORDER BY CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END;

SELECT '== contributions (by contribution_date) per month ==' AS '';
SELECT DATE_FORMAT(contribution_date, '%Y-%m') AS month, contribution_status, COUNT(*) AS n FROM contributions GROUP BY month, contribution_status ORDER BY month;

SELECT '== contributions: days from contribution_date to created_at and created_at to confirmed_at ==' AS '';
SELECT ROUND(AVG(DATEDIFF(created_at, contribution_date))) avg_days_late, ROUND(AVG(DATEDIFF(confirmed_at, created_at))) avg_days_to_confirm,
  ROUND(AVG(DATEDIFF(denied_at, created_at))) avg_days_to_deny FROM contributions;

SELECT '== text length: contributions.memo ==' AS '';
SELECT COUNT(*) n, ROUND(AVG(CHAR_LENGTH(memo))) avg_len, MAX(CHAR_LENGTH(memo)) max_len,
  SUM(CHAR_LENGTH(memo) <= 20) le_20, SUM(CHAR_LENGTH(memo) BETWEEN 21 AND 100) le_100, SUM(CHAR_LENGTH(memo) > 100) gt_100 FROM contributions;

SELECT '== per member: contributions ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM contributions GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: contributions per member and month (max month) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, MAX(n) n FROM (SELECT user_id, DATE_FORMAT(contribution_date,'%Y-%m') m, COUNT(*) n FROM contributions WHERE contribution_status = 'CONFIRMED' GROUP BY user_id, m) x GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== messages per contribution ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM contributions p LEFT JOIN (SELECT contribution_id AS pid, COUNT(*) n FROM contribution_messages GROUP BY contribution_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== contribution_messages: type, is_moderator, ai written, deleted ==' AS '';
SELECT type, is_moderator, ai_model IS NOT NULL, deleted_at IS NOT NULL, COUNT(*) AS n FROM contribution_messages WHERE 1=1 GROUP BY type, is_moderator, ai_model IS NOT NULL, deleted_at IS NOT NULL ORDER BY type, is_moderator, ai_model IS NOT NULL, deleted_at IS NOT NULL;

SELECT '== text length: contribution_messages.message ==' AS '';
SELECT COUNT(*) n, ROUND(AVG(CHAR_LENGTH(message))) avg_len, MAX(CHAR_LENGTH(message)) max_len,
  SUM(CHAR_LENGTH(message) <= 20) le_20, SUM(CHAR_LENGTH(message) BETWEEN 21 AND 100) le_100, SUM(CHAR_LENGTH(message) > 100) gt_100 FROM contribution_messages;

SELECT '== creation groups per contribution ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM contributions p LEFT JOIN (SELECT contribution_id AS pid, COUNT(*) n FROM contribution_creation_groups GROUP BY contribution_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== contribution_links: cycle, max_per_cycle, enabled, deleted ==' AS '';
SELECT cycle, max_per_cycle, link_enabled, deleted_at IS NOT NULL, COUNT(*) AS n FROM contribution_links WHERE 1=1 GROUP BY cycle, max_per_cycle, link_enabled, deleted_at IS NOT NULL ORDER BY cycle, max_per_cycle, link_enabled, deleted_at IS NOT NULL;

SELECT '== contributions per contribution link ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM contribution_links p LEFT JOIN (SELECT contribution_link_id AS pid, COUNT(*) n FROM contributions GROUP BY contribution_link_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== members registered per contribution link ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM contribution_links p LEFT JOIN (SELECT contribution_link_id AS pid, COUNT(*) n FROM users GROUP BY contribution_link_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

-- ───────────── creation groups ─────────────

SELECT '== members per creation group ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM creation_groups p LEFT JOIN (SELECT creation_group_id AS pid, COUNT(*) n FROM user_creation_groups GROUP BY creation_group_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: creation groups ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_creation_groups GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== contributions per creation group ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM creation_groups p LEFT JOIN (SELECT creation_group_id AS pid, COUNT(*) n FROM contribution_creation_groups GROUP BY creation_group_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

-- ───────────── transactions ─────────────

SELECT '== transactions: type, cross-community, from link, thank-you card, picture ==' AS '';
SELECT type_id, t.linked_user_community_uuid <> hc.community_uuid, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL, COUNT(*) AS n FROM transactions t JOIN communities hc ON hc.`foreign` = 0 WHERE 1=1 GROUP BY type_id, t.linked_user_community_uuid <> hc.community_uuid, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL ORDER BY type_id, t.linked_user_community_uuid <> hc.community_uuid, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL;

SELECT '== transactions: type, from link, thank-you card, picture (without community join) ==' AS '';
SELECT type_id, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL, COUNT(*) AS n FROM transactions WHERE 1=1 GROUP BY type_id, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL ORDER BY type_id, transaction_link_id IS NOT NULL, thank_you_card_id IS NOT NULL, transaction_picture_id IS NOT NULL;

SELECT '== transactions: type, amount (GDD) ==' AS '';
SELECT type_id, CASE WHEN ABS(amount_gdd4) IS NULL THEN 'null' WHEN ABS(amount_gdd4)<10000 THEN '<1' WHEN ABS(amount_gdd4)<100000 THEN '1-10' WHEN ABS(amount_gdd4)<500000 THEN '10-50' WHEN ABS(amount_gdd4)<1000000 THEN '50-100' WHEN ABS(amount_gdd4)<5000000 THEN '100-500' WHEN ABS(amount_gdd4)<10000000 THEN '500-1000' ELSE '>=1000' END AS gdd, COUNT(*) AS n FROM transactions WHERE 1=1 GROUP BY type_id, CASE WHEN ABS(amount_gdd4) IS NULL THEN 'null' WHEN ABS(amount_gdd4)<10000 THEN '<1' WHEN ABS(amount_gdd4)<100000 THEN '1-10' WHEN ABS(amount_gdd4)<500000 THEN '10-50' WHEN ABS(amount_gdd4)<1000000 THEN '50-100' WHEN ABS(amount_gdd4)<5000000 THEN '100-500' WHEN ABS(amount_gdd4)<10000000 THEN '500-1000' ELSE '>=1000' END ORDER BY type_id, CASE WHEN ABS(amount_gdd4) IS NULL THEN 'null' WHEN ABS(amount_gdd4)<10000 THEN '<1' WHEN ABS(amount_gdd4)<100000 THEN '1-10' WHEN ABS(amount_gdd4)<500000 THEN '10-50' WHEN ABS(amount_gdd4)<1000000 THEN '50-100' WHEN ABS(amount_gdd4)<5000000 THEN '100-500' WHEN ABS(amount_gdd4)<10000000 THEN '500-1000' ELSE '>=1000' END;

SELECT '== transactions: decay_calculation_type ==' AS '';
SELECT decay_calculation_type, COUNT(*) AS n FROM transactions WHERE 1=1 GROUP BY decay_calculation_type ORDER BY decay_calculation_type;

SELECT '== transactions per month ==' AS '';
SELECT DATE_FORMAT(balance_date, '%Y-%m') AS month, type_id, COUNT(*) AS n FROM transactions GROUP BY month, type_id ORDER BY month;

SELECT '== text length: transactions.memo ==' AS '';
SELECT COUNT(*) n, ROUND(AVG(CHAR_LENGTH(memo))) avg_len, MAX(CHAR_LENGTH(memo)) max_len,
  SUM(CHAR_LENGTH(memo) <= 20) le_20, SUM(CHAR_LENGTH(memo) BETWEEN 21 AND 100) le_100, SUM(CHAR_LENGTH(memo) > 100) gt_100 FROM transactions;

SELECT '== per member: transactions (all types) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM transactions GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: sends (type 2) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM transactions WHERE type_id = 2 GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: distinct people sent to ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(DISTINCT linked_user_gradido_id) n FROM transactions WHERE type_id = 2 GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: distinct people received from ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(DISTINCT linked_user_gradido_id) n FROM transactions WHERE type_id = 3 GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== balance of local members (last transaction), GDD ==' AS '';
SELECT CASE WHEN t.balance_gdd4 IS NULL THEN 'null' WHEN t.balance_gdd4<10000 THEN '<1' WHEN t.balance_gdd4<100000 THEN '1-10' WHEN t.balance_gdd4<500000 THEN '10-50' WHEN t.balance_gdd4<1000000 THEN '50-100' WHEN t.balance_gdd4<5000000 THEN '100-500' WHEN t.balance_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END AS gdd, COUNT(*) members FROM transactions t
JOIN (SELECT user_id, MAX(id) id FROM transactions GROUP BY user_id) l ON l.id = t.id GROUP BY gdd ORDER BY MIN(t.balance_gdd4);

SELECT '== transaction_reactions: emoji ==' AS '';
SELECT emoji, COUNT(*) AS n FROM transaction_reactions WHERE 1=1 GROUP BY emoji ORDER BY emoji;

SELECT '== transaction_pass_ons / transaction_pictures ==' AS '';
SELECT (SELECT COUNT(*) FROM transaction_pass_ons) pass_ons, (SELECT COUNT(*) FROM transaction_pictures) pictures,
  (SELECT COUNT(*) FROM transaction_picture_images) picture_images, (SELECT ROUND(AVG(LENGTH(image))) FROM transaction_picture_images) avg_image_bytes;

SELECT '== pending_transactions: type, state ==' AS '';
SELECT type_id, state, COUNT(*) AS n FROM pending_transactions WHERE 1=1 GROUP BY type_id, state ORDER BY type_id, state;

SELECT '== dlt_transactions: type, verified ==' AS '';
SELECT type_id, verified_at IS NOT NULL, COUNT(*) AS n FROM dlt_transactions WHERE 1=1 GROUP BY type_id, verified_at IS NOT NULL ORDER BY type_id, verified_at IS NOT NULL;

-- ───────────── transaction links ─────────────

SELECT '== transaction_links: state ==' AS '';
SELECT CASE WHEN redeemedAt IS NOT NULL THEN 'redeemed' WHEN deletedAt IS NOT NULL THEN 'deleted' WHEN validUntil < NOW() THEN 'expired' ELSE 'open' END AS state, COUNT(*) AS n FROM transaction_links WHERE 1=1 GROUP BY CASE WHEN redeemedAt IS NOT NULL THEN 'redeemed' WHEN deletedAt IS NOT NULL THEN 'deleted' WHEN validUntil < NOW() THEN 'expired' ELSE 'open' END ORDER BY CASE WHEN redeemedAt IS NOT NULL THEN 'redeemed' WHEN deletedAt IS NOT NULL THEN 'deleted' WHEN validUntil < NOW() THEN 'expired' ELSE 'open' END;

SELECT '== transaction_links: amount (GDD) ==' AS '';
SELECT CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END AS gdd, COUNT(*) AS n FROM transaction_links WHERE 1=1 GROUP BY CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END ORDER BY CASE WHEN amount_gdd4 IS NULL THEN 'null' WHEN amount_gdd4<10000 THEN '<1' WHEN amount_gdd4<100000 THEN '1-10' WHEN amount_gdd4<500000 THEN '10-50' WHEN amount_gdd4<1000000 THEN '50-100' WHEN amount_gdd4<5000000 THEN '100-500' WHEN amount_gdd4<10000000 THEN '500-1000' ELSE '>=1000' END;

SELECT '== transaction_links: days valid ==' AS '';
SELECT DATEDIFF(validUntil, createdAt) AS days, COUNT(*) AS n FROM transaction_links WHERE 1=1 GROUP BY DATEDIFF(validUntil, createdAt) ORDER BY DATEDIFF(validUntil, createdAt);

SELECT '== per member: transaction links created ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT userId AS user_id, COUNT(*) n FROM transaction_links GROUP BY userId) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: transaction links redeemed ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT redeemedBy AS user_id, COUNT(*) n FROM transaction_links WHERE redeemedBy IS NOT NULL GROUP BY redeemedBy) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== thank_you_greetings / pictures ==' AS '';
SELECT (SELECT COUNT(*) FROM thank_you_greetings) greetings, (SELECT COUNT(*) FROM thank_you_greeting_pictures) pictures;

-- ───────────── thank-you cards ─────────────

SELECT '== thank-you cards ==' AS '';
SELECT (SELECT COUNT(*) FROM thank_you_card_settings) settings, (SELECT COUNT(*) FROM thank_you_cards) cards,
  (SELECT COUNT(*) FROM thank_you_cards WHERE blocked_at IS NOT NULL) blocked, (SELECT COUNT(*) FROM thank_you_card_payments) payments;

SELECT '== payments per card ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM thank_you_cards p LEFT JOIN (SELECT card_id AS pid, COUNT(*) n FROM thank_you_card_payments GROUP BY card_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

-- ───────────── member's own lists ─────────────

SELECT '== per member: favorites ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_favorites GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== user_notes: subject_kind ==' AS '';
SELECT subject_kind, COUNT(*) AS n FROM user_notes WHERE 1=1 GROUP BY subject_kind ORDER BY subject_kind;

SELECT '== per member: notes ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_notes GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: kept pictures ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_kept_pictures GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: remarks (by moderators about the member) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM user_remarks GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== per member: lite sessions ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM lite_sessions GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== foreign_member_avatar_dates ==' AS '';
SELECT COUNT(*) n FROM foreign_member_avatar_dates;

-- ───────────── matching ─────────────

SELECT '== matching_entries: type, exact_sentence, keyed ==' AS '';
SELECT matching_type, exact_sentence, keyed_at IS NOT NULL, COUNT(*) AS n FROM matching_entries WHERE 1=1 GROUP BY matching_type, exact_sentence, keyed_at IS NOT NULL ORDER BY matching_type, exact_sentence, keyed_at IS NOT NULL;

SELECT '== per member: matching entries ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM matching_entries GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== event_matching_entries / arrivals ==' AS '';
SELECT (SELECT COUNT(*) FROM event_matching_entries) entries, (SELECT COUNT(*) FROM event_matching_arrivals) arrivals;

-- ───────────── chat ─────────────

SELECT '== chat_conversations: direct or group ==' AS '';
SELECT direct_pair_key IS NOT NULL, COUNT(*) AS n FROM chat_conversations WHERE 1=1 GROUP BY direct_pair_key IS NOT NULL ORDER BY direct_pair_key IS NOT NULL;

SELECT '== members per conversation ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM chat_conversations p LEFT JOIN (SELECT conversation_id AS pid, COUNT(*) n FROM chat_conversation_members GROUP BY conversation_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== messages per conversation ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM chat_conversations p LEFT JOIN (SELECT conversation_id AS pid, COUNT(*) n FROM chat_messages GROUP BY conversation_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== chat_messages: delivery_state, mail_state, reply, forwarded, edited, deleted ==' AS '';
SELECT delivery_state, mail_state, reply_to_message_uuid IS NOT NULL, forwarded_from_gradido_id IS NOT NULL, edited_at IS NOT NULL, deleted_at IS NOT NULL, COUNT(*) AS n FROM chat_messages WHERE 1=1 GROUP BY delivery_state, mail_state, reply_to_message_uuid IS NOT NULL, forwarded_from_gradido_id IS NOT NULL, edited_at IS NOT NULL, deleted_at IS NOT NULL ORDER BY delivery_state, mail_state, reply_to_message_uuid IS NOT NULL, forwarded_from_gradido_id IS NOT NULL, edited_at IS NOT NULL, deleted_at IS NOT NULL;

SELECT '== chat_messages per month ==' AS '';
SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS n FROM chat_messages GROUP BY month ORDER BY month;

SELECT '== chat_messages: local senders (conversations per member) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS conversations
FROM users u LEFT JOIN (SELECT gradido_id, COUNT(*) n FROM chat_conversation_members GROUP BY gradido_id) c ON c.gradido_id = u.gradido_id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== chat reactions / images / video servers ==' AS '';
SELECT (SELECT COUNT(*) FROM chat_message_reactions) reactions, (SELECT COUNT(*) FROM chat_message_images) images,
  (SELECT ROUND(AVG(LENGTH(image))) FROM chat_message_images) avg_image_bytes, (SELECT COUNT(*) FROM chat_video_servers) video_servers;

-- ───────────── support, crea, events ─────────────

SELECT '== support_tickets: closed, deleted, with group, resubmission ==' AS '';
SELECT closed_at IS NOT NULL, deleted_at IS NOT NULL, creation_group_id IS NOT NULL, resubmission_at IS NOT NULL, COUNT(*) AS n FROM support_tickets WHERE 1=1 GROUP BY closed_at IS NOT NULL, deleted_at IS NOT NULL, creation_group_id IS NOT NULL, resubmission_at IS NOT NULL ORDER BY closed_at IS NOT NULL, deleted_at IS NOT NULL, creation_group_id IS NOT NULL, resubmission_at IS NOT NULL;

SELECT '== messages per support ticket ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS parents, SUM(COALESCE(c.n,0)) AS children
FROM support_tickets p LEFT JOIN (SELECT support_ticket_id AS pid, COUNT(*) n FROM support_ticket_messages GROUP BY support_ticket_id) c ON c.pid = p.id
WHERE 1=1 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== support_ticket_messages: is_moderator, ai written ==' AS '';
SELECT is_moderator, ai_model IS NOT NULL, COUNT(*) AS n FROM support_ticket_messages WHERE 1=1 GROUP BY is_moderator, ai_model IS NOT NULL ORDER BY is_moderator, ai_model IS NOT NULL;

SELECT '== per member: support tickets ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM support_tickets GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== crea_records: verdicts ==' AS '';
SELECT crea_verdict, overall_verdict, moderator_final, COUNT(*) AS n FROM crea_records WHERE 1=1 GROUP BY crea_verdict, overall_verdict, moderator_final ORDER BY crea_verdict, overall_verdict, moderator_final;

SELECT '== per member: creachat threads ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT user_id, COUNT(*) n FROM creachat_threads GROUP BY user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== events: type ==' AS '';
SELECT type, COUNT(*) AS n FROM events WHERE 1=1 GROUP BY type ORDER BY type;

SELECT '== per member: events (affected) ==' AS '';
SELECT CASE WHEN COALESCE(c.n,0)=0 THEN '0' WHEN COALESCE(c.n,0)=1 THEN '1' WHEN COALESCE(c.n,0)=2 THEN '2' WHEN COALESCE(c.n,0)<=5 THEN '3-5' WHEN COALESCE(c.n,0)<=10 THEN '6-10' WHEN COALESCE(c.n,0)<=20 THEN '11-20' WHEN COALESCE(c.n,0)<=50 THEN '21-50' WHEN COALESCE(c.n,0)<=100 THEN '51-100' WHEN COALESCE(c.n,0)<=500 THEN '101-500' ELSE '>500' END AS bucket, COUNT(*) AS members, SUM(COALESCE(c.n,0)) AS `rows`
FROM users u LEFT JOIN (SELECT affected_user_id AS user_id, COUNT(*) n FROM events GROUP BY affected_user_id) c ON c.user_id = u.id
WHERE u.`foreign` = 0 GROUP BY bucket ORDER BY MIN(COALESCE(c.n,0));

SELECT '== project_brandings ==' AS '';
SELECT new_user_to_space, COUNT(*) AS n FROM project_brandings WHERE 1=1 GROUP BY new_user_to_space ORDER BY new_user_to_space;
