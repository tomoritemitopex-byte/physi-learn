port module Admin exposing (main)

import Browser
import Html exposing (Html, a, button, div, header, input, li, main_, p, section, span, strong, table, tbody, td, text, th, thead, tr, ul)
import Html.Attributes exposing (attribute, class, href, id, placeholder, scope, type_, value)
import Html.Events exposing (onClick, onInput, onSubmit)
import Http
import Json.Decode as Decode
import Json.Encode as Encode



-- PORTS


port navigate : String -> Cmd msg



-- DATA


type alias LessonRow =
    { id : String
    , slug : String
    , title : String
    , status : String
    , updatedAt : String
    }


type alias LearnerRow =
    { handle : String
    , lessonsStarted : Int
    , lessonsCompleted : Int
    , lastActive : Maybe String
    }


type alias FeedbackRow =
    { lessonTitle : String
    , handle : Maybe String
    , rating : String
    , comment : String
    }


type alias SystemStatus =
    { databaseUrlSet : Bool
    , databaseConnected : Bool
    , adminPasswordSet : Bool
    , aiUrlSet : Bool
    , aiKeySet : Bool
    , aiModelSet : Bool
    , lessonsTotal : Maybe Int
    , lessonsPublished : Maybe Int
    , learnersTotal : Maybe Int
    }


lessonRowDecoder : Decode.Decoder LessonRow
lessonRowDecoder =
    Decode.map5 LessonRow
        (Decode.field "id" Decode.string)
        (Decode.field "slug" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "status" Decode.string)
        (Decode.field "updated_at" Decode.string)


learnerRowDecoder : Decode.Decoder LearnerRow
learnerRowDecoder =
    Decode.map4 LearnerRow
        (Decode.field "handle" Decode.string)
        (Decode.field "lessons_started" Decode.int)
        (Decode.field "lessons_completed" Decode.int)
        (Decode.maybe (Decode.field "last_active" Decode.string))


feedbackRowDecoder : Decode.Decoder FeedbackRow
feedbackRowDecoder =
    Decode.map4 FeedbackRow
        (Decode.field "lesson_title" Decode.string)
        (Decode.maybe (Decode.field "handle" Decode.string))
        (Decode.field "rating" Decode.string)
        (Decode.field "comment" Decode.string)


systemDecoder : Decode.Decoder SystemStatus
systemDecoder =
    Decode.map8
        (\dbUrl dbConn adminPw aiUrl aiKey aiModel total rest ->
            SystemStatus dbUrl dbConn adminPw aiUrl aiKey aiModel total rest.published rest.learners
        )
        (Decode.field "database_url_set" Decode.bool)
        (Decode.field "database_connected" Decode.bool)
        (Decode.field "admin_password_set" Decode.bool)
        (Decode.field "ai_url_set" Decode.bool)
        (Decode.field "ai_key_set" Decode.bool)
        (Decode.field "ai_model_set" Decode.bool)
        (Decode.maybe (Decode.field "lessons_total" Decode.int))
        (Decode.map2
            (\published learners -> { published = published, learners = learners })
            (Decode.maybe (Decode.field "lessons_published" Decode.int))
            (Decode.maybe (Decode.field "learners_total" Decode.int)))


type Loaded a
    = Data a
    | Rejected String


softDecoder : Decode.Decoder a -> Decode.Decoder (Loaded a)
softDecoder inner =
    Decode.oneOf
        [ Decode.field "ok" Decode.bool
            |> Decode.andThen
                (\ok ->
                    if ok then
                        Decode.map Data inner

                    else
                        Decode.fail "not ok"
                )
        , Decode.map Rejected (Decode.field "error" Decode.string)
        ]



-- MODEL


type alias Model =
    { lessons : List LessonRow
    , learners : List LearnerRow
    , feedback : List FeedbackRow
    , system : Maybe SystemStatus
    , degraded : Bool
    , loadFailed : Bool
    , newTitle : String
    , busy : Bool
    , actionFailed : Bool
    , confirmingDelete : Maybe String
    }


init : () -> ( Model, Cmd Msg )
init _ =
    ( { lessons = []
      , learners = []
      , feedback = []
      , system = Nothing
      , degraded = False
      , loadFailed = False
      , newTitle = ""
      , busy = False
      , actionFailed = False
      , confirmingDelete = Nothing
      }
    , loadAll
    )


loadAll : Cmd Msg
loadAll =
    Cmd.batch
        [ Http.get
            { url = "/api/admin/lessons"
            , expect = Http.expectJson GotLessons (softDecoder lessonsDecoder)
            }
        , Http.get
            { url = "/api/admin/learners"
            , expect = Http.expectJson GotLearners (softDecoder learnersDecoder)
            }
        , Http.get
            { url = "/api/admin/system"
            , expect = Http.expectJson GotSystem (softDecoder (Decode.field "system" systemDecoder))
            }
        ]


learnersDecoder : Decode.Decoder ( List LearnerRow, List FeedbackRow )
learnersDecoder =
    Decode.map2 (\l f -> ( l, f ))
        (Decode.field "learners" (Decode.list learnerRowDecoder))
        (Decode.field "feedback" (Decode.list feedbackRowDecoder))


lessonsDecoder : Decode.Decoder (List LessonRow)
lessonsDecoder =
    Decode.field "lessons" (Decode.list lessonRowDecoder)



-- UPDATE


type Msg
    = GotLessons (Result Http.Error (Loaded (List LessonRow)))
    | GotLearners (Result Http.Error (Loaded ( List LearnerRow, List FeedbackRow )))
    | GotSystem (Result Http.Error (Loaded SystemStatus))
    | TitleChanged String
    | CreateSubmitted
    | Created (Result Http.Error (Maybe String))
    | TogglePublish LessonRow
    | PublishToggled (Result Http.Error Bool)
    | DeleteRequested String
    | DeleteCancelled
    | DeleteConfirmed String
    | DeleteDone (Result Http.Error Bool)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        GotLessons (Ok (Data lessons)) ->
            ( { model | lessons = lessons, loadFailed = False }, Cmd.none )

        GotLessons (Ok (Rejected _)) ->
            ( { model | degraded = True }, Cmd.none )

        GotLessons _ ->
            ( { model | loadFailed = True }, Cmd.none )

        GotLearners (Ok (Data ( learners, feedback ))) ->
            ( { model | learners = learners, feedback = feedback }, Cmd.none )

        GotLearners (Ok (Rejected _)) ->
            ( { model | degraded = True }, Cmd.none )

        GotLearners _ ->
            ( model, Cmd.none )

        GotSystem (Ok (Data system)) ->
            ( { model | system = Just system }, Cmd.none )

        GotSystem (Ok (Rejected _)) ->
            ( { model | degraded = True }, Cmd.none )

        GotSystem _ ->
            ( model, Cmd.none )

        TitleChanged t ->
            ( { model | newTitle = t, actionFailed = False }, Cmd.none )

        CreateSubmitted ->
            let
                title =
                    String.trim model.newTitle
            in
            if title == "" || model.busy then
                ( model, Cmd.none )

            else
                ( { model | busy = True, actionFailed = False }
                , Http.post
                    { url = "/api/admin/lessons"
                    , body = Http.jsonBody (encodeTitle title)
                    , expect = Http.expectJson Created (Decode.maybe (Decode.at [ "lesson", "id" ] Decode.string))
                    }
                )

        Created (Ok (Just lessonId)) ->
            ( { model | busy = False, newTitle = "" }, navigate ("/admin/lessons/" ++ lessonId) )

        Created _ ->
            ( { model | busy = False, actionFailed = True }, Cmd.none )

        TogglePublish row ->
            let
                nextStatus =
                    if row.status == "published" then
                        "draft"

                    else
                        "published"
            in
            ( { model | busy = True, actionFailed = False }
            , Http.request
                { method = "PUT"
                , url = "/api/admin/lessons/" ++ row.id
                , headers = []
                , body = Http.jsonBody (encodeStatus nextStatus)
                , expect = Http.expectJson PublishToggled (Decode.field "ok" Decode.bool)
                , timeout = Nothing
                , tracker = Nothing
                }
            )

        PublishToggled _ ->
            ( { model | busy = False }, loadAll )

        DeleteRequested lessonId ->
            ( { model | confirmingDelete = Just lessonId }, Cmd.none )

        DeleteCancelled ->
            ( { model | confirmingDelete = Nothing }, Cmd.none )

        DeleteConfirmed lessonId ->
            ( { model | confirmingDelete = Nothing, busy = True, actionFailed = False }
            , Http.request
                { method = "DELETE"
                , url = "/api/admin/lessons/" ++ lessonId
                , headers = []
                , body = Http.emptyBody
                , expect = Http.expectJson DeleteDone (Decode.field "ok" Decode.bool)
                , timeout = Nothing
                , tracker = Nothing
                }
            )

        DeleteDone _ ->
            ( { model | busy = False }, loadAll )


encodeTitle : String -> Encode.Value
encodeTitle title =
    Encode.object [ ( "title", Encode.string title ) ]


encodeStatus : String -> Encode.Value
encodeStatus status =
    Encode.object [ ( "status", Encode.string status ) ]



-- VIEW


statusRows : SystemStatus -> List ( String, Bool, String )
statusRows s =
    let
        aiReady =
            s.aiUrlSet && s.aiKeySet && s.aiModelSet
    in
    [ ( "Database — Neon Postgres"
      , s.databaseUrlSet && s.databaseConnected
      , if s.databaseUrlSet then
            "DATABASE_URL is set but the ledger did not answer — check the connection string, then redeploy."

        else
            "Set DATABASE_URL on Vercel (Production + Preview), then redeploy."
      )
    , ( "Admin password"
      , s.adminPasswordSet
      , "Set ADMIN_PASSWORD on Vercel (Production + Preview), then redeploy."
      )
    , ( "AI tutor — provider"
      , aiReady
      , "Set AI_API_URL, AI_API_KEY and AI_MODEL on Vercel when you want the AI tutor (TOM-12)."
      )
    ]


ratingTag : String -> String
ratingTag rating =
    if rating == "helpful" then
        "tag tagLime"

    else if rating == "wrong" then
        "tag tagCoral"

    else
        "tag tagDim"


view : Model -> Html Msg
view model =
    main_ [ class "pageWrap" ]
        [ header [ class "topbar" ]
            [ a [ class "brand focus", href "/", attribute "aria-label" "PHYSI Learn home" ]
                [ span [ class "brandMark", attribute "aria-hidden" "true" ] [ text "P" ]
                , span [] [ text "PHYSI Learn" ]
                ]
            , span [ class "ecosystem" ] [ text "Admin" ]
            ]
        , if model.degraded then
            div [ class "adminCard" ]
                [ Html.h1 [] [ text "Database is not configured" ]
                , p []
                    [ text "Set "
                    , Html.code [] [ text "DATABASE_URL" ]
                    , text " in the server environment and run "
                    , Html.code [] [ text "npm run migrate" ]
                    , text ", then reload."
                    ]
                ]

          else
            text ""
        , if model.loadFailed then
            p [ class "notice", attribute "role" "alert" ]
                [ text "Could not reach the admin data. Check the connection, then reload the page." ]

          else
            text ""
        , case model.system of
            Just system ->
                section [ class "adminCard", attribute "aria-labelledby" "system-title" ]
                    [ Html.h2 [ id "system-title" ] [ text "System status" ]
                    , p [ class "notice" ]
                        [ text "What this school runs on. Values never leave the server — only whether each thing is set." ]
                    , ul [ class "statusList" ]
                        (List.map
                            (\( label, ok, hint ) ->
                                li [ class "statusRow" ]
                                    [ span [ class (if ok then "tag tagLime" else "tag tagCoral") ]
                                        [ text (if ok then "configured" else "missing") ]
                                    , div []
                                        [ strong [] [ text label ]
                                        , if not ok then
                                            p [] [ text hint ]

                                          else
                                            text ""
                                        ]
                                    ]
                            )
                            (statusRows system)
                        )
                    , p [ class "monoDim" ]
                        [ text
                            (case ( system.lessonsTotal, system.lessonsPublished, system.learnersTotal ) of
                                ( Just total, Just published, Just learners ) ->
                                    String.fromInt published ++ "/" ++ String.fromInt total ++ " lessons published · " ++ String.fromInt learners ++ " learners enrolled"

                                _ ->
                                    "Ledger counts unavailable."
                            )
                        ]
                    ]

            Nothing ->
                text ""
        , section [ class "adminCard", attribute "aria-labelledby" "lessons-title" ]
            [ Html.h2 [ id "lessons-title" ] [ text "Lessons" ]
            , Html.form [ class "newLessonRow", onSubmit CreateSubmitted ]
                [ input
                    [ class "fieldInput focus"
                    , placeholder "New lesson title — e.g. Why voltage drives current"
                    , value model.newTitle
                    , onInput TitleChanged
                    , attribute "aria-label" "New lesson title"
                    ]
                    []
                , button
                    [ class "primary focus slim"
                    , type_ "submit"
                    , Html.Attributes.disabled (model.busy || String.trim model.newTitle == "")
                    ]
                    [ text (if model.busy then "Creating…" else "Create") ]
                ]
            , if model.actionFailed then
                p [ class "notice errorText", attribute "role" "alert" ] [ text "That action did not go through. Try again." ]

              else
                text ""
            , if List.isEmpty model.lessons then
                p [ class "notice" ] [ text "No lessons yet. Create the first one above." ]

              else
                table [ class "adminTable" ]
                    [ thead []
                        [ tr []
                            [ th [ scope "col" ] [ text "Title" ]
                            , th [ scope "col" ] [ text "Status" ]
                            , th [ scope "col" ] [ text "Updated" ]
                            , th [ scope "col" ] [ text "Actions" ]
                            ]
                        ]
                    , tbody [] (List.map (lessonRowView model) model.lessons)
                    ]
            ]
        , section [ class "adminCard", attribute "aria-labelledby" "learners-title" ]
            [ Html.h2 [ id "learners-title" ] [ text "Learners" ]
            , if List.isEmpty model.learners then
                p [ class "notice" ] [ text "No learner activity yet." ]

              else
                table [ class "adminTable" ]
                    [ thead []
                        [ tr []
                            [ th [ scope "col" ] [ text "Handle" ]
                            , th [ scope "col" ] [ text "Started" ]
                            , th [ scope "col" ] [ text "Completed" ]
                            , th [ scope "col" ] [ text "Last active" ]
                            ]
                        ]
                    , tbody [] (List.map learnerRowView model.learners)
                    ]
            ]
        , section [ class "adminCard", attribute "aria-labelledby" "feedback-title" ]
            [ Html.h2 [ id "feedback-title" ] [ text "Recent feedback" ]
            , if List.isEmpty model.feedback then
                p [ class "notice" ] [ text "No feedback yet." ]

              else
                ul [ class "feedbackList" ] (List.map feedbackRowView model.feedback)
            ]
        ]


lessonRowView : Model -> LessonRow -> Html Msg
lessonRowView model row =
    tr []
        [ td []
            [ a [ class "focus lessonLink", href ("/admin/lessons/" ++ row.id) ] [ text row.title ]
            , span [ class "monoDim" ] [ text (" /" ++ row.slug) ]
            ]
        , td []
            [ span [ class (if row.status == "published" then "tag tagLime" else "tag tagDim") ] [ text row.status ]
            ]
        , td [ class "monoDim" ] [ text (String.left 10 row.updatedAt) ]
        , td [ class "actionRow" ]
            (if model.confirmingDelete == Just row.id then
                [ button [ class "danger slim focus", type_ "button", onClick (DeleteConfirmed row.id), Html.Attributes.disabled model.busy ]
                    [ text "Confirm delete?" ]
                , button [ class "secondary focus slim", type_ "button", onClick DeleteCancelled ] [ text "Cancel" ]
                ]

             else
                [ button [ class "secondary focus slim", type_ "button", onClick (TogglePublish row), Html.Attributes.disabled model.busy ]
                    [ text (if row.status == "published" then "Unpublish" else "Publish") ]
                , button [ class "danger slim focus", type_ "button", onClick (DeleteRequested row.id) ] [ text "Delete" ]
                ]
            )
        ]


learnerRowView : LearnerRow -> Html Msg
learnerRowView row =
    tr []
        [ td [] [ text ("@" ++ row.handle) ]
        , td [ class "tnum" ] [ text (String.fromInt row.lessonsStarted) ]
        , td [ class "tnum" ] [ text (String.fromInt row.lessonsCompleted) ]
        , td [ class "monoDim" ]
            [ text
                (case row.lastActive of
                    Just t ->
                        String.replace "T" " " (String.left 16 t)

                    Nothing ->
                        "—"
                )
            ]
        ]


feedbackRowView : FeedbackRow -> Html Msg
feedbackRowView row =
    li []
        [ span [ class (ratingTag row.rating) ] [ text row.rating ]
        , text " "
        , strong [] [ text row.lessonTitle ]
        , case row.handle of
            Just h ->
                span [ class "monoDim" ] [ text (" · @" ++ h) ]

            Nothing ->
                text ""
        , if row.comment /= "" then
            p [] [ text row.comment ]

          else
            text ""
        ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.none



-- MAIN


main : Program () Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }
