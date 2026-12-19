DROP TRIGGER staff_only;
--> statement-breakpoint
CREATE TRIGGER staff_only BEFORE INSERT ON staff_profiles WHEN NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.user_id AND (role='staff' OR (role='owner' AND NEW.salary_paise=0))) BEGIN SELECT RAISE(ABORT,'staff_only'); END;
--> statement-breakpoint
CREATE TRIGGER owner_seller_unpaid BEFORE UPDATE OF salary_paise ON staff_profiles WHEN NEW.salary_paise<>0 AND EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.user_id AND role='owner') BEGIN SELECT RAISE(ABORT,'owner_seller_unpaid'); END;
--> statement-breakpoint
CREATE TRIGGER owner_seller_no_salary BEFORE INSERT ON salary_transactions WHEN EXISTS(SELECT 1 FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE p.franchise_id=NEW.franchise_id AND p.id=NEW.staff_id AND u.role='owner') BEGIN SELECT RAISE(ABORT,'owner_seller_no_salary'); END;
--> statement-breakpoint
INSERT INTO staff_profiles(id,franchise_id,created_by,user_id,salary_type,salary_paise,joining_date) SELECT lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||substr(lower(hex(randomblob(2))),2)||'-'||substr('89ab',1+abs(random())%4,1)||substr(lower(hex(randomblob(2))),2)||'-'||lower(hex(randomblob(6))),u.franchise_id,u.id,u.id,'monthly',0,'2000-01-01' FROM users u WHERE u.role='owner' AND NOT EXISTS(SELECT 1 FROM staff_profiles p WHERE p.franchise_id=u.franchise_id AND p.user_id=u.id);
