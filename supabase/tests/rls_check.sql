\set ON_ERROR_STOP 0
grant usage on schema public, auth to authenticated;
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema auth to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-00000000000c');
set role authenticated;
-- A signs up, tries to self-verify
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into profiles (id, first_name, city, status, is_admin) values ('00000000-0000-0000-0000-00000000000a','Ann','Sugar Land','verified',true);
select 'A status after insert', status, is_admin from profiles where id=auth.uid();
insert into profile_private (id, street_address) values (auth.uid(), '1 Main St');
-- pending A cannot post
insert into tasks (requester_id,type,title,city) values (auth.uid(),'errand','Pick up meds','Sugar Land');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into profiles (id, first_name, city) values (auth.uid(),'Bo','Richmond');
insert into profile_private (id, street_address, phone) values (auth.uid(), '2 Oak Ln', '555');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into profiles (id, first_name, city) values (auth.uid(),'Cy','Richmond');
reset role;
update profiles set is_admin = true, status='verified' where id='00000000-0000-0000-0000-00000000000c';
set role authenticated;
-- admin C verifies A and B
update profiles set status='verified' where id in ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b');
select 'admin sees private', count(*) from profile_private;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into tasks (id, requester_id,type,title,city,offer_amount) values ('11111111-1111-1111-1111-111111111111',auth.uid(),'errand','Pick up meds','Sugar Land',15);
insert into tasks (requester_id,type,title,city,offer_amount) values (auth.uid(),'errand','Too much pay','Sugar Land',60);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'B sees A private (expect 0)', count(*) from profile_private where id='00000000-0000-0000-0000-00000000000a';
select 'B contact before match (expect 0)', count(*) from get_match_contact('11111111-1111-1111-1111-111111111111');
insert into offers (task_id, helper_id, amount) values ('11111111-1111-1111-1111-111111111111', auth.uid(), 20);
select accept_offer((select id from offers limit 1)); -- B cannot accept
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select 'A sees offers', count(*) from offers;
select accept_offer((select id from offers limit 1));
select 'task', status, agreed_amount from tasks where id='11111111-1111-1111-1111-111111111111';
select 'A contact', * from get_match_contact('11111111-1111-1111-1111-111111111111');
insert into messages (task_id, sender_id, body) values ('11111111-1111-1111-1111-111111111111', auth.uid(), 'hi');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into messages (task_id, sender_id, body) values ('11111111-1111-1111-1111-111111111111', auth.uid(), 'intruder');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'B contact', * from get_match_contact('11111111-1111-1111-1111-111111111111');
select 'B msgs', count(*) from messages;
update profiles set tasks_done = 99 where id = auth.uid();
select complete_task('11111111-1111-1111-1111-111111111111');
select 'B tasks_done', tasks_done from profiles where id=auth.uid();
insert into thanks (task_id, from_id, to_id, note) values ('11111111-1111-1111-1111-111111111111', auth.uid(), '00000000-0000-0000-0000-00000000000a', 'thanks!');
select 'thanks', count(*) from thanks;
